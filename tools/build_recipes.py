#!/usr/bin/env python3
"""Build the Crafting Recipes page, the Crafting Planner page and their shared data file.

  public/recipes.html        every synthesis with your odds, ingredients and where to buy them
  public/planner.html        a route from your skill to a target, built on the server's skill-up rules
  public/data/recipes.json   the data both pages read

Data: data/ffxi_crafting.db (recipes with Phoenix's era reversions, vendors with map grids) and the
guild rank test items from the server's scripts/globals/hobbies/crafting/guild_master.lua.
AH prices are read live by the pages from /data/ah-prices.json.
"""
import json, os, re, sqlite3, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from page_template import html_head, layout_open, layout_close, page_end
from lib.constants import GUILD_NPC_LOCATIONS
from lib.mapgrid import npc_grid

DB = os.path.join(ROOT, 'data', 'ffxi_crafting.db')
NAMES = os.path.join(ROOT, 'public', 'data', 'items', 'names.json')
SERVER = os.environ.get('LSB_ROOT', os.path.join(os.path.dirname(ROOT), 'phoenix-server'))
OUT_JSON = os.path.join(ROOT, 'public', 'data', 'recipes.json')
OUT_RECIPES = os.path.join(ROOT, 'public', 'recipes.html')
OUT_PLANNER = os.path.join(ROOT, 'public', 'planner.html')

CRAFTS = ['wood', 'smith', 'gold', 'cloth', 'leather', 'bone', 'alchemy', 'cook']
ERA = ('ROTZ', 'COP', 'TOAU', 'WOTG')
GUILD_OF = {'WOODWORKING': 'wood', 'SMITHING': 'smith', 'GOLDSMITHING': 'gold', 'CLOTHCRAFT': 'cloth',
            'LEATHERCRAFT': 'leather', 'BONECRAFT': 'bone', 'ALCHEMY': 'alchemy', 'COOKING': 'cook'}


def title(s):
    return (s or '').replace('_', ' ').title().replace("'S ", "'s ").replace("D'O", "d'O")


def zone_disp(z):
    return title(z).replace('San Doria', "San d'Oria").replace("San D'oria", "San d'Oria")


def main():
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    names = json.load(open(NAMES, encoding='utf-8')) if os.path.exists(NAMES) else {}
    items = {r['id']: r for r in db.execute('SELECT id, name, stack, ex, rare, base_price FROM items')}

    def iname(i):
        return names.get(str(i)) or title(items[i]['name']) if i in items else f'Item #{i}'

    # ── recipes ──
    recs, used = [], set()
    for r in db.execute(f"SELECT * FROM recipes WHERE desynth=0 AND (content_tag IS NULL OR content_tag IN {ERA}) ORDER BY id"):
        lv = [r[c] or 0 for c in CRAFTS]
        if max(lv) <= 0:
            continue
        ing = [[i, q] for i, q in db.execute('SELECT item_id, qty FROM recipe_ingredients WHERE recipe_id=? ORDER BY item_id', (r['id'],))]
        hq = [[r['hq1'], r['hq1_qty']], [r['hq2'], r['hq2_qty']], [r['hq3'], r['hq3_qty']]]
        used.update(i for i, _ in ing)
        used.update([r['result'], r['crystal']] + [h[0] for h in hq])
        # [id, result, qty, levels(8), crystal, ingredients, hq tiers, key item, tag]
        recs.append([r['id'], r['result'], r['result_qty'], lv, r['crystal'], ing, hq, r['key_item'] or 0, r['content_tag'] or ''])

    # ── where to buy each ingredient: vendors that actually stock it ──
    vend = defaultdict(list)
    q = ("SELECT item_id, type, zone, where_, price, gate, qty_lo, notes FROM sources "
         "WHERE type IN ('npc_shop','guild_shop','regional_vendor') AND price > 0")
    for s in db.execute(q):
        iid = s['item_id']
        if iid not in used:
            continue
        if s['type'] == 'guild_shop':
            if s['gate'] == 'player-sold only':
                continue
            loc = GUILD_NPC_LOCATIONS.get(s['where_'])
            zone = loc[1] if loc else ''
            grid = npc_grid(s['where_'], zone) if zone else ''
            note = 'guild shop' + (f", {s['notes'].split('; ')[-1]}" if s['notes'] else '')
            vend[iid].append([s['price'], title(s['where_']), zone, grid, note])
        elif s['type'] == 'npc_shop':
            vend[iid].append([s['price'], title(s['where_']), zone_disp(s['zone']), npc_grid(s['where_'], s['zone']), s['gate'] or ''])
        else:
            who = re.sub(r'_', ' ', s['where_'] or '')
            vend[iid].append([s['price'], who, title(s['zone']) + ' regional', '', s['gate'] or 'only while your nation holds the region'])
    for iid in vend:
        seen, keep = set(), []
        for v in sorted(vend[iid], key=lambda v: (bool(v[4] and 'regional' not in v[2] and 'guild' not in v[4]), v[0])):
            k = (v[1], v[2])
            if k not in seen:
                seen.add(k)
                keep.append(v)
        vend[iid] = keep[:4]

    # ── guild rank test items (rank k is reached by turning in item k at skill >= 10k - 2) ──
    tests = {}
    gm = os.path.join(SERVER, 'scripts', 'globals', 'hobbies', 'crafting', 'guild_master.lua')
    enum_path = os.path.join(SERVER, 'scripts', 'enum', 'item.lua')
    if os.path.exists(gm) and os.path.exists(enum_path):
        enum = {m[0]: int(m[1]) for m in re.findall(r"^\s*([A-Z0-9_]+)\s*=\s*(\d+),", open(enum_path, encoding='utf-8', errors='ignore').read(), re.M)}
        src = open(gm, encoding='utf-8', errors='ignore').read()
        body = src[src.index('testItemTable'):]
        for g in re.finditer(r"\[xi\.guild\.(\w+)\]\s*=\s*\{(.*?)\}", body, re.S):
            if g[1] in GUILD_OF:
                ids = [enum.get(x) for x in re.findall(r"xi\.item\.(\w+)", g[2])]
                tests[GUILD_OF[g[1]]] = [i for i in ids if i]
                used.update(tests[GUILD_OF[g[1]]])
    else:
        print(f'  rank tests: SKIPPED, {gm} not found')

    used.discard(0)
    out_items = {}
    for i in sorted(used):
        if i in items:
            it = items[i]
            out_items[i] = [iname(i), it['stack'] or 1, it['base_price'] or 0, 1 if it['ex'] else 0]
    data = {'crafts': CRAFTS, 'recipes': recs, 'items': out_items, 'vendors': vend, 'tests': tests,
            'note': 'Built from the Phoenix server data. Prices are vendor prices before fame discount.'}
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
    print(f'recipes.json: {len(recs)} recipes, {len(out_items)} items, {len(vend)} with vendors, '
          f'{os.path.getsize(OUT_JSON) // 1024} KB')

    tpl = os.path.join(HERE, 'templates')
    for out, tname, ttl, desc, crumb in (
            (OUT_RECIPES, 'recipes_body.html', 'Crafting Recipes · Phoenix era 75',
             'Every Phoenix synthesis with your success, HQ and skill-up odds, and where to buy every ingredient.',
             'Crafting Recipes'),
            (OUT_PLANNER, 'planner_body.html', 'Crafting Planner · Phoenix era 75',
             'Plan a route from your crafting skill to your target with Phoenix era skill-up rules, rank tests and a shopping list.',
             'Crafting Planner')):
        body = open(os.path.join(tpl, tname), encoding='utf-8').read()
        css = open(os.path.join(tpl, 'craftbook.css'), encoding='utf-8').read()
        js = open(os.path.join(tpl, 'craftbook.js'), encoding='utf-8').read()
        html = html_head(ttl, desc, 'https://ffxicrafting.com/' + os.path.basename(out)[:-5], extra_css=css)
        html += layout_open(active='tools', crumbs=[('Home', '/'), ('Market Tools', None), (crumb, None)])
        html += body + '\n<script>\n' + js + '\n</script>\n'
        html += layout_close()
        html += page_end()
        with open(out, 'w', encoding='utf-8') as f:
            f.write(html)
        print(f'{os.path.basename(out)}: {os.path.getsize(out) // 1024} KB')


if __name__ == '__main__':
    main()
