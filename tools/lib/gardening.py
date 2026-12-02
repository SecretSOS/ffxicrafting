"""Gardening: seeds, elements and exact harvest odds, matching Phoenix's server code.

Sources (phoenix-server):
  src/map/items/item_flowerpot.h / .cpp   seed and element numbering; isTree(); crystal feeds
  src/map/utils/gardenutils.cpp           CalculateResults(): how the harvest is picked
  sql/gardening_results.sql               results per (seed, element1, element2), weights total 100
  settings/default/map.lua                GARDEN_DAY/MOONPHASE/POT/MH_AURA_MATTERS all false by default

How a harvest is picked (CalculateResults):
  * 'element1' is the crystal fed at the second-sprouts stage (every seed gets this one);
    'element2' is the crystal fed at the first-sprouts stage, which only the two-crystal seeds
    (Fruit, Cactus Stems, Tree Cuttings, Tree Saplings: isTree) get. Not fed = 0 (None).
  * elements[0..8]: +10 for element1, +10 for element2 (two-crystal seeds only), +10 for the seed's own
    element. (Day / pot / moon / Mog House aura would add more, but Phoenix's defaults turn them off.)
  * strength = elements[element1] (or the largest element when element1 is None), plus for two-crystal
    seeds elements[element2] (or the largest when None).
  * strength += int((100 - strength) * k / 32), k = random 0..32 set when you plant.
  * walk the result list in order adding weights; the first result whose running total is above strength
    is the harvest; the quantity scales with where strength sits inside that result's slice.
So the odds are not weight / 100: results early in a list can be out of reach once your base strength is past them.
"""
import re
from collections import defaultdict

ELEMENTS = ['None', 'Fire', 'Ice', 'Wind', 'Earth', 'Lightning', 'Water', 'Light', 'Dark']

# seed number: (name, seed item id, own element, takes two crystals)
SEEDS = {
    1: ('Fruit Seeds', 574, 6, True),
    2: ('Herb Seeds', 572, 3, False),
    3: ('Grain Seeds', 575, 1, False),
    4: ('Vegetable Seeds', 573, 4, False),
    5: ('Cactus Stems', 1236, 7, True),
    6: ('Tree Cuttings', 1237, 2, True),
    7: ('Tree Saplings', 0, 8, True),
    8: ('Wildgrass Seeds', 2235, 5, False),
}

# Harvest results that aren't in the site's item list (no item page), named here so they still show.
EXTRA_NAMES = {948: 'Carnation', 958: 'Marguerite', 1238: 'Bag of Tree Saplings', 2202: 'Clump of Garidav Wildgrass',
               2204: 'Parasite Worm', 2205: 'Gregarious Worm', 5605: 'Bunch of Sharug Greens',
               5606: 'Bunch of Azouph Greens', 5608: 'Zegham Carrot'}

_WHERE = re.compile(r'seed (\d+) / elem (\d+)\+(\d+)')
_WEIGHT = re.compile(r'weight (\d+)')


def load(db):
    """{(seed, element1, element2): [{'id', 'lo', 'hi', 'w'}, ...] in server order} from the sources table.
    build_db.py inserts gardening rows in gardening_results.sql order (resultId), so rowid keeps that order."""
    combos = defaultdict(list)
    for r in db.execute("SELECT item_id, where_, qty_lo, qty_hi, notes FROM sources "
                        "WHERE type='gardening' ORDER BY rowid"):
        m = _WHERE.search(r[1] or '')
        w = _WEIGHT.search(r[4] or '')
        if not m or not w:
            continue
        key = (int(m.group(1)), int(m.group(2)), int(m.group(3)))
        lo = r[2] or 1
        combos[key].append({'id': r[0], 'lo': lo, 'hi': r[3] or lo, 'w': int(w.group(1))})
    return combos


def base_strength(seed, e1, e2):
    _name, _iid, own, tree = SEEDS[seed]
    el = [0] * 9
    el[e1] += 10
    if tree:
        el[e2] += 10
    el[own] += 10
    s = max(el) if e1 == 0 else el[e1]
    if tree:
        s += max(el) if e2 == 0 else el[e2]
    return s


def odds(seed, e1, e2, rows):
    """Exact harvest odds for one seed + crystals: [{'id', 'chance' (0-100), 'qlo', 'qhi'}], best first.
    Results that can't happen are left out."""
    if not rows:
        return []
    if sum(r['w'] for r in rows) != 100:
        # Rows are missing (an older database that dropped items outside the site's list), so the exact
        # walk can't be done. Fall back to each result's share of the weight and mark it approximate.
        tot = float(sum(r['w'] for r in rows))
        out = [{'id': r['id'], 'chance': r['w'] / tot * 100, 'qlo': r['lo'], 'qhi': r['hi'], 'approx': True} for r in rows]
        return sorted(out, key=lambda x: -x['chance'])
    base = base_strength(seed, e1, e2)
    hits = defaultdict(list)
    for k in range(33):
        s = base + int((100 - base) * (k / 32.0))
        cum, pick = 0, None
        for i, r in enumerate(rows):
            cum += r['w']
            if s < cum:
                pick = i
                break
        if pick is None:
            pick = len(rows) - 1
            cum = sum(r['w'] for r in rows)
        r = rows[pick]
        p = (s - (cum - r['w'])) / float(r['w']) if r['w'] else 1.0
        q = r['hi'] if p >= 1.0 else int(r['lo'] + p * (1 + r['hi'] - r['lo']))
        hits[pick].append(q)
    out = []
    for i, qs in hits.items():
        out.append({'id': rows[i]['id'], 'chance': len(qs) / 33.0 * 100, 'qlo': min(qs), 'qhi': max(qs)})
    out.sort(key=lambda x: -x['chance'])
    return out
