"""Generate public/data/timers-fish.json for the Personal Timers page (Fish of the Day).

Only what the hook-chance math needs (fishingutils.cpp, as ported in the Fishing Codex):
  f:  {fish id: [name, skill, size, ranking, hour pattern, moon pattern, month pattern, rarity, flags]}
  b:  {bait id: [name, type, flags]}
  r:  [[rod id, name, size, max rank, legendary]]
  fb: {fish id: [[bait id, power], ...]}
  sp: {"zone|area": [fish ids]}   fish that live in that fishing area
  z:  {"zone|area": [city 0/1, zone difficulty, junk items here, regular monsters, [[NM name, rarity, max respawn,
       bait, alt bait], ...]]}   what else a cast can bring up there (FishingCheck), from the server's fishing SQL
       (../phoenix-server, the fork Phoenix runs; ../lsb-server if it's missing) and the zone types in data/zones.
Junk items (is_item) are left out: they're rolled separately from fish. Baits and rods with no era source are left
out too, and so is any fish that only bites those baits.
"""
import json, os, re, sqlite3

ROOT = os.path.join(os.path.dirname(__file__), '..')
DB = os.path.join(ROOT, 'data', 'ffxi_crafting.db')
OUT = os.path.join(ROOT, 'public', 'data', 'timers-fish.json')

c = sqlite3.connect(DB)
fish = {}
for r in c.execute('SELECT item_id, name, skill, size_type, ranking, hour_pattern, moon_pattern, month_pattern, '
                   'rarity, flags, is_item FROM fish ORDER BY name'):
    if r[10]:
        continue
    fish[r[0]] = [r[1], r[2] or 0, r[3] or 'small', r[4] or 0, r[5] or 0, r[6] or 0, r[7] or 0, r[8] or 1000, r[9] or 0]

# Only baits and rods you can actually get on Phoenix: at least one source in era content (NULL/ROTZ/COP/TOAU).
# This drops later-expansion gear the server tables still list (Judge's Rod, Lu Shang's +1, Ebisu +1, Maze Monger...).
ERA = "(content IS NULL OR content IN ('ROTZ', 'COP', 'TOAU'))"
obtainable = {r[0] for r in c.execute(f'SELECT DISTINCT item_id FROM sources WHERE {ERA}')}
baits = {r[0]: [r[1], r[2], r[3] or 0] for r in c.execute('SELECT item_id, name, type, flags FROM fishing_baits')
         if r[0] in obtainable}
rods = [list(r) for r in c.execute('SELECT item_id, name, size_type, max_rank, COALESCE(legendary, 0) '
                                     'FROM fishing_rods ORDER BY max_rank, name') if r[0] in obtainable]
fb = {}
for fid, bid, pw in c.execute('SELECT fish_item_id, bait_item_id, power FROM fishing_bait_for ORDER BY fish_item_id, power DESC'):
    if fid in fish and bid in baits and pw:
        fb.setdefault(fid, []).append([bid, pw])
sp = {}
for zone, area, fid in c.execute('SELECT DISTINCT zone, area, fish_item_id FROM fishing_areas ORDER BY zone, area'):
    if fid in fish:
        sp.setdefault(f'{zone}|{area}', []).append(fid)

# ── What else bites at each spot (same reading as PowerTool's fish spots) ──
SERVER = next((p for p in (os.path.join(ROOT, '..', 'phoenix-server'), os.path.join(ROOT, '..', 'lsb-server'))
               if os.path.isdir(os.path.join(p, 'sql'))), None)
CITY_FALLBACK = {'ahturhganwhitegate', 'alzahbi', 'bastokmarkets', 'bastokmines', 'heavenstower', 'kazham',
                 'lowerjeuno', 'metalworks', 'mhaura', 'norg', 'northernsandoria', 'portbastok', 'portjeuno',
                 'portsandoria', 'portwindurst', 'rabao', 'ruludegardens', 'selbina', 'southernsandoria',
                 'tavnaziansafehold', 'upperjeuno', 'windurstwalls', 'windurstwaters', 'windurstwoods',
                 'chateaudoraguille', 'nashmau'}


def zkey(s):
    return re.sub(r'[^a-z0-9]', '', (s or '').lower())


def sql_rows(path, table):
    out = []
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            for line in f:
                if line.startswith('INSERT INTO `%s`' % table):
                    body = line[line.index('(') + 1: line.rindex(')')]
                    out.append([x.strip().strip("'") for x in re.findall(r"'(?:[^'\\]|\\.)*'|[^,]+", body)])
    except OSError:
        pass
    return out


z = {}
if SERVER:
    sql = os.path.join(SERVER, 'sql')
    zrows = sql_rows(os.path.join(sql, 'fishing_zone.sql'), 'fishing_zone')
    zname = {r[0]: r[1] for r in zrows}
    zdiff = {zkey(r[1]): int(r[2]) for r in zrows}
    area_id = {(zkey(zname.get(r[0], '')), r[2]): int(r[1]) for r in sql_rows(os.path.join(sql, 'fishing_area.sql'), 'fishing_area')}
    city = set()
    zdir = os.path.join(SERVER, 'data', 'zones')
    if os.path.isdir(zdir):
        for zn in os.listdir(zdir):
            try:
                with open(os.path.join(zdir, zn, 'zone.yaml'), encoding='utf-8') as fh:
                    for line in fh:
                        if line.startswith('type:'):
                            if 'city' in line:
                                city.add(zkey(zn))
                            break
            except OSError:
                pass
    city = city or CITY_FALLBACK
    # fishing_mob: name=1, zoneid=2, nm=12, areaid=14, rarity=15, max_respawn=17, bait=18, alt bait=19, quest_only=21, disabled=22
    mobs = {}
    for r in sql_rows(os.path.join(sql, 'fishing_mob.sql'), 'fishing_mob'):
        try:
            if int(r[22]) or int(r[21]):
                continue
            mobs.setdefault(zkey(zname.get(r[2], '')), []).append(
                (r[1].replace('_', ' '), int(r[12]), int(r[14]), int(r[15]), int(r[17]), int(r[18]), int(r[19])))
        except (IndexError, ValueError):
            continue
    junk = {}
    for zone, area, n in c.execute('SELECT fa.zone, fa.area, COUNT(*) FROM fishing_areas fa JOIN fish f ON f.item_id = fa.fish_item_id '
                                   'WHERE f.is_item = 1 GROUP BY fa.zone, fa.area'):
        junk[f'{zone}|{area}'] = n
    for key in sp:
        zone, area = key.split('|', 1)
        zk, aid = zkey(zone), area_id.get((zkey(zone), area))
        ms = [m for m in mobs.get(zk, []) if m[2] == 0 or aid is None or m[2] == aid]
        z[key] = [1 if zk in city else 0, zdiff.get(zk, 0), junk.get(key, 0), sum(1 for m in ms if not m[1]),
                  [[m[0], m[3], m[4], m[5], m[6]] for m in ms if m[1]]]
else:
    print('warning: no ../phoenix-server or ../lsb-server sql folder; spot data left out')

data = {'f': fish, 'b': baits, 'r': rods, 'fb': fb, 'sp': sp, 'z': z}
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    json.dump(data, fh, separators=(',', ':'), ensure_ascii=False)
    fh.write('\n')
print(f'timers-fish.json: {len(fish)} fish, {len(baits)} baits, {len(rods)} rods, {len(sp)} areas, {len(z)} with spot data')
