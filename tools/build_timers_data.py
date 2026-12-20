"""Generate public/data/timers-fish.json for the Personal Timers page (Fish of the Day).

Only what the hook-chance math needs (fishingutils.cpp, as ported in the Fishing Codex):
  f:  {fish id: [name, skill, size, ranking, hour pattern, moon pattern, month pattern, rarity, flags]}
  b:  {bait id: [name, type, flags]}
  r:  [[rod id, name, size, max rank, legendary]]
  fb: {fish id: [[bait id, power], ...]}
  sp: {"zone|area": [fish ids]}   fish that live in that fishing area
Junk items (is_item) are left out: they're rolled separately from fish.
"""
import json, os, sqlite3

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

baits = {r[0]: [r[1], r[2], r[3] or 0] for r in c.execute('SELECT item_id, name, type, flags FROM fishing_baits')}
rods = [list(r) for r in c.execute('SELECT item_id, name, size_type, max_rank, COALESCE(legendary, 0) '
                                     'FROM fishing_rods ORDER BY max_rank, name')]
fb = {}
for fid, bid, pw in c.execute('SELECT fish_item_id, bait_item_id, power FROM fishing_bait_for ORDER BY fish_item_id, power DESC'):
    if fid in fish and bid in baits and pw:
        fb.setdefault(fid, []).append([bid, pw])
sp = {}
for zone, area, fid in c.execute('SELECT DISTINCT zone, area, fish_item_id FROM fishing_areas ORDER BY zone, area'):
    if fid in fish:
        sp.setdefault(f'{zone}|{area}', []).append(fid)

data = {'f': fish, 'b': baits, 'r': rods, 'fb': fb, 'sp': sp}
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
    json.dump(data, fh, separators=(',', ':'), ensure_ascii=False)
    fh.write('\n')
print(f'timers-fish.json: {len(fish)} fish, {len(baits)} baits, {len(rods)} rods, {len(sp)} areas')
