#!/usr/bin/env python3
"""Generate gardening-data.js from the crafting database.

Odds are exact: tools/lib/gardening.py follows Phoenix's server code (see its docstring).
results["seed-element1-element2"] = [[item_id, qty_lo, qty_hi, chance_pct], ...], best first.
element1 = the second-sprouts crystal (the only crystal for one-crystal seeds);
element2 = the first-sprouts crystal (two-crystal seeds only, else 0).
"""

import json
import os
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import gardening as G
from page_template import _load_icon_positions

DB = os.path.join(os.path.dirname(__file__), '..', 'data', 'ffxi_crafting.db')
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'gardening-data.js')


def fmt_name(name):
    return name.replace('_', ' ').title().replace("'S ", "'s ").replace(' Of ', ' of ').replace(' The ', ' the ')


conn = sqlite3.connect(DB)
names = {r[0]: r[1] for r in conn.execute("SELECT id, name FROM items")}
combos = G.load(conn)
conn.close()

items_used = {}
results = {}
for (seed, e1, e2), rows in combos.items():
    out = []
    for o in G.odds(seed, e1, e2, rows):
        out.append([o['id'], o['qlo'], o['qhi'], round(o['chance'], 1)])
        items_used[o['id']] = fmt_name(names[o['id']]) if o['id'] in names else G.EXTRA_NAMES.get(o['id'], 'Item #%d' % o['id'])
    results[f"{seed}-{e1}-{e2}"] = out

data = {
    "seeds": {str(k): [v[0], v[1], v[3], v[2]] for k, v in G.SEEDS.items()},
    "elems": G.ELEMENTS,
    "items": {str(k): v for k, v in items_used.items()},
    "results": results,
    "icons": {str(i): p for i, p in ((i, (_load_icon_positions() or {}).get(str(i))) for i in sorted(items_used)) if p},
    "nolink": sorted(i for i in items_used if i not in names),
}

js = "var GD=" + json.dumps(data, separators=(',', ':')) + ";"

with open(OUT, 'w', encoding='utf-8') as f:
    f.write(js)

print(f"Wrote {os.path.getsize(OUT):,} bytes to {OUT}")
print(f"  {len(items_used)} unique items")
print(f"  {len(results)} seed/crystal combos")
