#!/usr/bin/env python3
"""Generate public/item/<id>-<slug>.html for every qualifying item, plus public/sitemap.xml.

Usage:  python tools/build_items.py [db_path]
"""
import sqlite3, os, sys, re
from html import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB   = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'data', 'ffxi_crafting.db')
ITEM_DIR = os.path.join(ROOT, 'public', 'item')
SITEMAP  = os.path.join(ROOT, 'public', 'sitemap.xml')
SITE     = 'https://ffxicrafting.com'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib.constants import CRAFT_NAMES as CRAFTS, ERA_SQL
from page_template import html_head, layout_open, layout_close, page_end, icon_html

DESC_PATH = os.path.join(ROOT, 'data', 'item_descriptions.json')

db = sqlite3.connect(DB)
db.row_factory = sqlite3.Row

LSB_COMMIT = db.execute("SELECT v FROM meta WHERE k='lsb_commit'").fetchone()['v']
LSB_SHORT  = LSB_COMMIT[:10]
LSB_URL    = f'https://github.com/LandSandBoat/server/tree/{LSB_COMMIT}'

ki_names = {}
try:
    for r in db.execute('SELECT key_item_id, name, gp_cost FROM guild_key_items'):
        ki_names[r[0]] = (r[1], r[2])
except Exception:
    pass

# ─── Helpers ────────────────────────────────────────────────────────────────

def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

def pretty(n):
    w = n.replace('_', ' ').title().split()
    return ' '.join(x.lower() if k and x in ('Of','The','And','A') else x for k, x in enumerate(w))

def pretty_zone(z):
    if not z: return ''
    return z.replace('_', ' ').title()

def fmt_pct(p):
    if p is None: return '—'
    return f'{int(p)}%' if p == int(p) else f'{p:.1f}%'

def fmt_gil(g):
    if not g: return ''
    return f'{g:,}'

def fmt_level(lo, hi):
    if lo is None: return ''
    if hi is None or lo == hi: return str(lo)
    return f'{lo}–{hi}'

# ─── Load data ──────────────────────────────────────────────────────────────

print('Loading data...', flush=True)

descriptions = {}
if os.path.exists(DESC_PATH):
    import json
    with open(DESC_PATH, encoding='utf-8') as f:
        descriptions = json.load(f)
    print(f'  {len(descriptions)} item descriptions loaded')

items = {}
for r in db.execute('SELECT * FROM items'):
    items[r['id']] = dict(r)

sources_by_item = {}
for r in db.execute(f'SELECT * FROM sources WHERE content IS NULL OR content IN {ERA_SQL}'):
    sources_by_item.setdefault(r['item_id'], []).append(dict(r))

# Gardening rows are stored as where_ "seed S / elem A+B", notes "weight W" (Phoenix gardening_results).
# Seed and element numbers per Phoenix src/map/items/item_flowerpot.h (FLOWERPOT_PLANT_TYPE / _ELEMENT_TYPE).
GARDEN_SEED_NAMES = {1: 'Fruit Seeds', 2: 'Herb Seeds', 3: 'Grain Seeds', 4: 'Vegetable Seeds', 5: 'Cactus Stems',
                     6: 'Tree Cuttings', 7: 'Tree Saplings', 8: 'Wildgrass Seeds'}
GARDEN_ELEM_NAMES = ['None', 'Fire', 'Ice', 'Wind', 'Earth', 'Lightning', 'Water', 'Light', 'Dark']
_GARDEN_RX = re.compile(r'seed (\d+) / elem (\d+)\+(\d+)')
_WEIGHT_RX = re.compile(r'weight (\d+)')
GARDEN_TOTAL = {}   # where_ -> total weight of every result for that seed + element pair
for _rows in sources_by_item.values():
    for _s in _rows:
        if _s['type'] == 'gardening':
            _w = _WEIGHT_RX.search(_s['notes'] or '')
            if _w:
                GARDEN_TOTAL[_s['where_']] = GARDEN_TOTAL.get(_s['where_'], 0) + int(_w.group(1))

recipes = {}
for r in db.execute(f'SELECT * FROM recipes WHERE content_tag IS NULL OR content_tag IN {ERA_SQL}'):
    recipes[r['id']] = dict(r)

recipe_ings = {}
for r in db.execute('SELECT * FROM recipe_ingredients'):
    recipe_ings.setdefault(r['recipe_id'], []).append((r['item_id'], r['qty']))

# ─── Build lookups ──────────────────────────────────────────────────────────

used_in      = {}  # item_id -> recipes using it as ingredient (synthesis)
made_by      = {}  # item_id -> recipes producing it (synthesis)
desynth_from = {}  # item_id -> desynth recipes where item is a result
can_desynth  = {}  # item_id -> desynth recipes where item is the ingredient

for rid, rec in recipes.items():
    ings = recipe_ings.get(rid, [])
    if rec['desynth']:
        for k in ('result','hq1','hq2','hq3'):
            if rec[k]:
                desynth_from.setdefault(rec[k], []).append(rec)
        for iid, _ in ings:
            can_desynth.setdefault(iid, []).append(rec)
    else:
        for iid, _ in ings:
            used_in.setdefault(iid, []).append(rec)
        for k in ('result','hq1','hq2','hq3'):
            if rec[k]:
                made_by.setdefault(rec[k], []).append(rec)

# ─── Qualifying items ──────────────────────────────────────────────────────

qualifying = set(sources_by_item.keys())
for rid, rec in recipes.items():
    for k in ('result','hq1','hq2','hq3','crystal'):
        if rec[k]:
            qualifying.add(rec[k])
    for iid, _ in recipe_ings.get(rid, []):
        qualifying.add(iid)
qualifying = sorted(iid for iid in qualifying if iid in items)

item_urls = {}
for iid in qualifying:
    item_urls[iid] = f'/item/{iid}-{slug(items[iid]["name"])}'

print(f'{len(qualifying)} qualifying items', flush=True)

# ─── HTML helpers ───────────────────────────────────────────────────────────

def _icon(iid, size=20):
    return icon_html(iid, size)

def item_link(iid, icon=True):
    if iid not in items:
        return f'[{iid}]'
    name = escape(pretty(items[iid]['name']))
    ico = _icon(iid) if icon else ''
    if iid in item_urls:
        return f'<a href="{item_urls[iid]}" class="icon-link">{ico}{name}</a>'
    return f'{ico}{name}'

SOURCE_ORDER = [
    ('Vendors',        ['npc_shop','guild_shop','guild_vendor','regional_vendor',
                        'conquest_vendor','besieged_vendor','curio_vendor']),
    ('Guild Points',   ['guild_points']),
    ('Mob Drops',      ['mob_drop']),
    ('Mob Steals',     ['mob_steal']),
    ('Crystal Drops',  ['mob_crystal']),
    ('Battlefields',   ['battlefield']),
    ('Mining',         ['mining']),
    ('Logging',        ['logging']),
    ('Harvesting',     ['harvesting']),
    ('Excavation',     ['excavation']),
    ('Chocobo Digging',['chocobo_dig']),
    ('Gardening',      ['gardening']),
    ('Fishing',        ['fishing']),
    ('Clamming',       ['clamming']),
    ('Treasure Chests',['treasure_chest']),
    ('Treasure Coffers',['treasure_coffer']),
    ('Field Caskets',  ['field_casket']),
    ('Quests',         ['quest']),
]

def _src_attr(s):
    return f' data-src="{escape(s["file"])}"' if s.get('file') else ''

def _gate(s):
    return f' <span class="pill">{escape(s["gate"])}</span>' if s.get('gate') else ''

def _garden_pairs_text(pairs):
    """pairs: set of (a, b) element numbers. Collapse 'X with every element (or none)' into one phrase."""
    left, parts = set(pairs), []
    for e in range(8, -1, -1):
        if all((e, x) in left or (x, e) in left for x in range(9)):
            parts.append(f'{GARDEN_ELEM_NAMES[e]} + any element (or none)')
            left = {p for p in left if e not in p}
    for a, b in sorted(left, key=lambda p: (-max(p), -min(p))):
        if a == b:
            parts.append(f'{GARDEN_ELEM_NAMES[a]} only' if a else 'No element')
        elif 0 in (a, b):
            parts.append(f'{GARDEN_ELEM_NAMES[max(a, b)]} only')
        else:
            parts.append(f'{GARDEN_ELEM_NAMES[max(a, b)]} + {GARDEN_ELEM_NAMES[min(a, b)]}')
    seen, out = set(), []
    for p in parts:
        if p not in seen:
            seen.add(p); out.append(p)
    return ', '.join(out)


def render_gardening(group):
    by_seed, raw = {}, []
    for s in group:
        m = _GARDEN_RX.search(s['where_'] or '')
        if not m:
            raw.append(s)
            continue
        seed, a, b = int(m.group(1)), int(m.group(2)), int(m.group(3))
        w = _WEIGHT_RX.search(s['notes'] or '')
        tot = GARDEN_TOTAL.get(s['where_'])
        ch = (int(w.group(1)) / tot * 100) if (w and tot) else None
        d = by_seed.setdefault(seed, {'pairs': set(), 'ch': []})
        d['pairs'].add((a, b))
        if ch is not None:
            d['ch'].append(ch)
    h = ('<p class="soft" style="font-size:.85em;margin:.2em 0 .6em">The two strongest elements in the pot decide the harvest. '
         'They come from the crystals you feed it, plus the day and a few other factors. Chance = how often this item is the result for that seed and those elements.</p>')
    h += '<table><thead><tr><th>Seed</th><th>Elements</th><th class="num">Chance</th></tr></thead><tbody>'
    for seed in sorted(by_seed, key=lambda k: -max(by_seed[k]['ch'] or [0])):
        d = by_seed[seed]
        lo, hi = (min(d['ch']), max(d['ch'])) if d['ch'] else (None, None)
        ch = '—' if lo is None else (f'{lo:.0f}%' if round(lo) == round(hi) else f'{lo:.0f}–{hi:.0f}%')
        h += (f'<tr><td>{escape(GARDEN_SEED_NAMES.get(seed, f"Seed {seed}"))}</td>'
              f'<td>{escape(_garden_pairs_text(d["pairs"]))}</td><td class="num">{ch}</td></tr>')
    for s in raw:
        h += f'<tr{_src_attr(s)}><td>{escape(s["where_"] or "—")}</td><td class="soft">{escape(s["notes"] or "")}</td><td class="num">{fmt_pct(s["pct"])}</td></tr>'
    return h + '</tbody></table>'


def render_sources(item_sources):
    rows = [s for s in item_sources if s['type'] not in ('synthesis','desynthesis')]
    if not rows:
        return ''
    h = '<section class="panel pad" id="sources"><h2>Where to get it <span class="src-toggle" id="srcToggle" role="button" tabindex="0">show sources</span></h2>'
    for label, types in SOURCE_ORDER:
        group = [s for s in rows if s['type'] in types]
        if not group:
            continue
        stype = group[0]['type']
        h += f'<h3>{escape(label)}</h3>'

        if stype in ('npc_shop','guild_shop','guild_vendor','regional_vendor',
                     'conquest_vendor','besieged_vendor','curio_vendor'):
            h += '<table><thead><tr><th>NPC</th><th>Zone</th><th class="num">Price</th><th class="hide-sm">Notes</th></tr></thead><tbody>'
            for s in sorted(group, key=lambda s: (s['price'] or 999999)):
                h += f'<tr{_src_attr(s)}><td>{escape(s["where_"] or "—")}{_gate(s)}</td><td>{escape(pretty_zone(s["zone"]))}</td><td class="num">{fmt_gil(s["price"])}</td><td class="soft hide-sm">{escape(s["notes"] or "")}</td></tr>'
            h += '</tbody></table>'

        elif stype in ('mob_drop','mob_steal'):
            h += '<table><thead><tr><th>Monster</th><th>Zone</th><th class="num">Rate</th><th class="hide-sm">Level</th><th class="hide-sm">Info</th></tr></thead><tbody>'
            for s in sorted(group, key=lambda s: (-(s['pct'] or 0))):
                h += f'<tr{_src_attr(s)}><td>{escape(s["where_"] or "—")}{_gate(s)}</td><td>{escape(pretty_zone(s["zone"]))}</td><td class="num">{fmt_pct(s["pct"])}</td><td class="hide-sm">{fmt_level(s["level_lo"],s["level_hi"])}</td><td class="soft hide-sm">{escape(s["notes"] or "")}</td></tr>'
            h += '</tbody></table>'

        elif stype == 'battlefield':
            h += '<table><thead><tr><th>Battlefield</th><th>Zone</th><th class="num">Rate</th><th class="hide-sm">Notes</th></tr></thead><tbody>'
            for s in sorted(group, key=lambda s: (-(s['pct'] or 0))):
                h += f'<tr{_src_attr(s)}><td>{escape(s["where_"] or "—")}</td><td>{escape(pretty_zone(s["zone"]))}</td><td class="num">{fmt_pct(s["pct"])}</td><td class="soft hide-sm">{escape(s["notes"] or "")}</td></tr>'
            h += '</tbody></table>'

        elif stype in ('mining','logging','harvesting','excavation','clamming'):
            h += '<table><thead><tr><th>Zone</th><th class="num">Rate</th><th class="hide-sm">Notes</th></tr></thead><tbody>'
            for s in sorted(group, key=lambda s: (-(s['pct'] or 0))):
                h += f'<tr{_src_attr(s)}><td>{escape(pretty_zone(s["zone"]))}</td><td class="num">{fmt_pct(s["pct"])}</td><td class="soft hide-sm">{escape(s["notes"] or "")}</td></tr>'
            h += '</tbody></table>'

        elif stype == 'gardening':
            h += render_gardening(group)

        elif stype == 'fishing':
            h += '<table><thead><tr><th>Zone</th><th>Details</th><th class="hide-sm">Notes</th></tr></thead><tbody>'
            for s in group:
                h += f'<tr{_src_attr(s)}><td>{escape(pretty_zone(s["zone"]))}</td><td>{escape(s["where_"] or "—")}</td><td class="soft hide-sm">{escape(s["notes"] or "")}</td></tr>'
            h += '</tbody></table>'

        elif stype == 'quest':
            h += '<table><thead><tr><th>Quest</th><th>Zone</th><th class="hide-sm">Notes</th></tr></thead><tbody>'
            for s in group:
                h += f'<tr{_src_attr(s)}><td>{escape(s["where_"] or "—")}</td><td>{escape(pretty_zone(s["zone"]))}</td><td class="soft hide-sm">{escape(s["notes"] or "")}</td></tr>'
            h += '</tbody></table>'

        else:
            h += '<table><thead><tr><th>Zone</th><th>Details</th><th class="hide-sm">Notes</th></tr></thead><tbody>'
            for s in group:
                h += f'<tr{_src_attr(s)}><td>{escape(pretty_zone(s["zone"]))}</td><td>{escape(s["where_"] or "")}</td><td class="soft hide-sm">{escape(s["notes"] or "")}</td></tr>'
            h += '</tbody></table>'
    h += '</section>'
    return h


def _dedup(recs):
    seen, out = set(), []
    for r in recs:
        if r['id'] not in seen:
            seen.add(r['id'])
            out.append(r)
    return out

def _recipe_craft_cell(rec):
    craft = CRAFTS.get(rec['main_craft'], rec['main_craft'] or '')
    subs = []
    for sk in ('wood','smith','gold','cloth','leather','bone','alchemy','cook'):
        if rec[sk] and sk != rec['main_craft']:
            subs.append(f'{CRAFTS.get(sk,sk)} {rec[sk]}')
    sub_h = f' <span class="soft">({", ".join(subs)})</span>' if subs else ''
    ki = ''
    if rec['key_item']:
        ki_info = ki_names.get(rec['key_item'])
        ki_label = escape(ki_info[0]) if ki_info else 'Key Item'
        ki = f' <span class="pill ki" title="{ki_label} — GP Key Item">{ki_label}</span>'
    tag = rec.get('content_tag') or ''
    tag_h = (' <span class="pill wotg">WotG</span>' if tag == 'WOTG'
             else (f' <span class="pill">{escape(tag)}</span>' if tag else ''))
    return f'{escape(craft)} {rec["main_level"]}{sub_h}{ki}{tag_h}'

def _recipe_result_cell(rec):
    result = item_link(rec['result'])
    qty = f' ×{rec["result_qty"]}' if rec['result_qty'] > 1 else ''
    hqs = []
    for k in ('hq1','hq2','hq3'):
        if rec[k] and rec[k] != rec['result']:
            hq = rec[f'{k}_qty']
            hqs.append(item_link(rec[k]) + (f' ×{hq}' if hq > 1 else ''))
    hq_h = f' <span class="soft">HQ: {" / ".join(hqs)}</span>' if hqs else ''
    return f'{result}{qty}{hq_h}'

def _recipe_ings_cell(rec):
    ings = recipe_ings.get(rec['id'], [])
    crystal = item_link(rec['crystal']) if rec['crystal'] else ''
    parts = ([crystal] if crystal else []) + [
        item_link(i) + (f' ×{q}' if q > 1 else '') for i, q in ings]
    return ' · '.join(parts)


def render_recipe_section(recs, heading, desc=''):
    recs = _dedup(recs)
    if not recs:
        return ''
    h = f'<section class="panel pad"><h2>{escape(heading)}</h2>'
    if desc:
        h += f'<p class="soft">{escape(desc)}</p>'
    h += '<table><thead><tr><th>Recipe</th><th>Result</th><th class="hide-sm">Ingredients</th></tr></thead><tbody>'
    for rec in sorted(recs, key=lambda r: (r['main_craft'] or '', r['main_level'])):
        h += f'<tr><td>{_recipe_craft_cell(rec)}</td><td>{_recipe_result_cell(rec)}</td><td class="ings hide-sm">{_recipe_ings_cell(rec)}</td></tr>'
    h += '</tbody></table></section>'
    return h


def render_desynth_from(recs):
    recs = _dedup(recs)
    if not recs:
        return ''
    h = '<section class="panel pad"><h2>Desynths from</h2><p class="soft">Break these items to obtain this.</p>'
    h += '<table><thead><tr><th>Craft</th><th>Break</th><th>Results</th></tr></thead><tbody>'
    for rec in sorted(recs, key=lambda r: (r['main_craft'] or '', r['main_level'])):
        ings = recipe_ings.get(rec['id'], [])
        break_h = ' · '.join(item_link(i) + (f' ×{q}' if q > 1 else '') for i, q in ings)
        results = []
        for k, qk in [('result','result_qty'),('hq1','hq1_qty'),('hq2','hq2_qty'),('hq3','hq3_qty')]:
            if rec[k]:
                lbl = '' if k == 'result' else f' <span class="soft">({k.upper()})</span>'
                results.append(item_link(rec[k]) + (f' ×{rec[qk]}' if rec[qk] > 1 else '') + lbl)
        h += f'<tr><td>{_recipe_craft_cell(rec)}</td><td>{break_h}</td><td>{" / ".join(results)}</td></tr>'
    h += '</tbody></table></section>'
    return h


def render_can_desynth(recs):
    if not recs:
        return ''
    h = '<section class="panel pad"><h2>Can be desynthed</h2><p class="soft">Break this item to obtain:</p>'
    h += '<table><thead><tr><th>Craft</th><th>Results</th></tr></thead><tbody>'
    for rec in sorted(recs, key=lambda r: (r['main_craft'] or '', r['main_level'])):
        results = []
        for k, qk in [('result','result_qty'),('hq1','hq1_qty'),('hq2','hq2_qty'),('hq3','hq3_qty')]:
            if rec[k]:
                lbl = '' if k == 'result' else f' <span class="soft">({k.upper()})</span>'
                results.append(item_link(rec[k]) + (f' ×{rec[qk]}' if rec[qk] > 1 else '') + lbl)
        h += f'<tr><td>{_recipe_craft_cell(rec)}</td><td>{" / ".join(results)}</td></tr>'
    h += '</tbody></table></section>'
    return h

# ─── Page-specific CSS (kept inline, shared CSS comes from /style.css) ─────

ITEM_CSS = """\
.item-head{display:flex;align-items:center;gap:14px}
.item-icon{image-rendering:pixelated;flex-shrink:0;vertical-align:middle;border-radius:2px}
.icon-link{display:inline-flex;align-items:center;gap:4px}
h1{font-size:clamp(1.6rem,3.5vw,2.2rem)}
h2{font-size:1.25rem;padding-bottom:.4em;border-bottom:1px solid var(--rule);border-left:none;padding-left:0}
h3{font-size:1rem;margin:1.2em 0 .4em;color:var(--ink-soft)}
h3:first-child{margin-top:0}
.meta{color:var(--ink-soft);margin:.15em 0 0;font-size:.9rem}
.flag{display:inline-block;font-size:.72rem;border-radius:4px;padding:1px 7px;margin-right:4px;border:1px solid var(--rule);color:var(--ink-faint)}
.flag.ex{border-color:var(--gil);color:var(--gil)}
.flag.rare{border-color:var(--best);color:var(--best)}
table{font-size:.88rem;margin-bottom:.4em}
.soft{color:var(--ink-soft);font-size:.85rem}
.ings{font-size:.84rem;color:var(--ink-soft)}
.src-toggle{font-size:.76rem;color:var(--ink-faint);cursor:pointer;border-bottom:1px dashed var(--rule);margin-left:8px}
.src-toggle:hover{color:var(--ink-soft)}
.src-cell{font-size:.72rem;color:var(--ink-faint);font-family:ui-monospace,monospace;word-break:break-all}
.ffxi-tooltip{background:#1e2244;border:2px solid #5a5e8a;border-radius:0;padding:12px 16px;display:flex;gap:12px;align-items:flex-start;margin-top:14px;max-width:480px;box-shadow:inset 0 0 0 1px #0d1028,0 2px 8px rgba(0,0,0,.4)}
.ffxi-tooltip .tt-icon{image-rendering:pixelated;flex-shrink:0;width:32px;height:32px;margin-top:2px}
.ffxi-tooltip .tt-body{flex:1;min-width:0}
.ffxi-tooltip .tt-name{color:#e8e4d0;font-size:14px;font-weight:600;margin:0 0 4px;font-family:var(--font-body);line-height:1.3}
.ffxi-tooltip .tt-desc{color:#b0acc0;font-size:12.5px;line-height:1.5;margin:0;font-family:var(--font-body)}
@media(max-width:700px){table{font-size:.8rem}.ffxi-tooltip{max-width:100%}}"""

SRC_TOGGLE_JS = """\
var st=document.getElementById('srcToggle');
if(st){var on=false;function toggleSrc(){on=!on;st.textContent=on?'hide sources':'show sources';
document.querySelectorAll('#sources tr[data-src]').forEach(function(tr){
var ex=tr.querySelector('.src-cell');
if(on&&!ex){var td=document.createElement('td');td.className='src-cell';td.textContent=tr.getAttribute('data-src');tr.appendChild(td)}
else if(!on&&ex){ex.remove()}});
document.querySelectorAll('#sources thead tr').forEach(function(tr){
var ex=tr.querySelector('.src-th');
if(on&&!ex){var th=document.createElement('th');th.className='src-th';th.textContent='Source';tr.appendChild(th)}
else if(!on&&ex){ex.remove()}});
}st.onclick=toggleSrc;st.onkeydown=function(e){if(e.key==='Enter')toggleSrc()}}"""

# ─── Page builder ───────────────────────────────────────────────────────────

def build_page(iid):
    it = items[iid]
    name = pretty(it['name'])
    ne = escape(name)
    item_slug = slug(it['name'])

    page = html_head(
        f'{ne} — FFXI Crafting',
        f'Where to get {ne} in FFXI — sources, recipes, prices',
        f'https://ffxicrafting.com/item/{iid}-{item_slug}',
        extra_css=ITEM_CSS)

    page += layout_open(
        active='',
        crumbs=[('Home', '/'), (ne, None)])

    # Icon
    icon_img = icon_html(iid, 32).rstrip()

    # Flags line
    flags = ''
    if it['ex']:
        flags += '<span class="flag ex">Ex</span>'
    if it['rare']:
        flags += '<span class="flag rare">Rare</span>'
    if it['no_auction']:
        flags += '<span class="flag">No AH</span>'

    meta_parts = []
    if it['stack']:
        meta_parts.append(f'Stack: {it["stack"]}')
    if it['base_price']:
        meta_parts.append(f'NPC: {it["base_price"]:,}g')
    meta_text = ' · '.join(meta_parts)

    sep = ' ' if flags and meta_text else ''

    # Infobox
    infobox = f'<div class="infobox"><div class="infobox-head">{ne}</div>'
    infobox += f'<div class="infobox-row"><span class="infobox-label">Item ID</span><span class="infobox-val">{iid}</span></div>'
    if it['stack']:
        infobox += f'<div class="infobox-row"><span class="infobox-label">Stack</span><span class="infobox-val">{it["stack"]}</span></div>'
    flag_parts = []
    if it['ex']: flag_parts.append('Ex')
    if it['rare']: flag_parts.append('Rare')
    if it['no_auction']: flag_parts.append('No AH')
    if flag_parts:
        infobox += f'<div class="infobox-row"><span class="infobox-label">Flags</span><span class="infobox-val">{", ".join(flag_parts)}</span></div>'
    if it['base_price']:
        infobox += f'<div class="infobox-row"><span class="infobox-label">Base Price</span><span class="infobox-val">{it["base_price"]:,} gil</span></div>'
    infobox += '</div>'

    # Header
    # FFXI tooltip
    desc_text = descriptions.get(str(iid), '')
    tooltip_html = ''
    if desc_text:
        tt_icon = icon_html(iid, 20).rstrip()
        tooltip_html = f'<div class="ffxi-tooltip">{tt_icon}<div class="tt-body"><p class="tt-name">{ne}</p><p class="tt-desc">{escape(desc_text)}</p></div></div>'

    page += f' <header class="panel pad">\n'
    page += f'  {infobox}\n'
    page += f'  <div class="item-head">{icon_img}<div>\n'
    page += f'  <h1>{ne}</h1>\n'
    page += f'  <p class="meta">{flags}{sep}{meta_text}</p>\n'
    page += '  </div></div>\n'
    if tooltip_html:
        page += f'  {tooltip_html}\n'
    page += ' </header>\n'

    # Sections
    sec  = render_sources(sources_by_item.get(iid, []))
    sec += render_recipe_section(used_in.get(iid, []), 'Used in')
    sec += render_recipe_section(made_by.get(iid, []), 'Made by', 'Synthesis recipes that produce this item.')
    sec += render_desynth_from(desynth_from.get(iid, []))
    sec += render_can_desynth(can_desynth.get(iid, []))

    if not sec:
        sec = '<section class="panel pad"><p class="soft">No source, recipe, or desynth data in the current era scope.</p></section>'

    page += f' {sec}\n'

    page += layout_close(LSB_COMMIT)
    page += f'<script>\n{SRC_TOGGLE_JS}\n</script>\n'
    page += page_end()

    return page

# ─── Generate pages ────────────────────────────────────────────────────────

os.makedirs(ITEM_DIR, exist_ok=True)

print('Generating item pages...', flush=True)
total_bytes = 0
for i, iid in enumerate(qualifying):
    html = build_page(iid)
    path = os.path.join(ITEM_DIR, f'{iid}-{slug(items[iid]["name"])}.html')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)
    total_bytes += len(html.encode('utf-8'))
    item_slug = slug(items[iid]['name'])
    redir = f'<!doctype html><meta http-equiv="refresh" content="0;url=/item/{iid}-{item_slug}"><link rel="canonical" href="/item/{iid}-{item_slug}">'
    with open(os.path.join(ITEM_DIR, f'{iid}.html'), 'w', encoding='utf-8') as f:
        f.write(redir)
    if (i + 1) % 1000 == 0:
        print(f'  {i+1}/{len(qualifying)}...', flush=True)

# ─── Sitemap ────────────────────────────────────────────────────────────────

print('Writing sitemap.xml...', flush=True)
sm = '<?xml version="1.0" encoding="UTF-8"?>\n'
sm += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
sm += f'<url><loc>{SITE}/</loc></url>\n'
sm += f'<url><loc>{SITE}/calculator</loc></url>\n'
sm += f'<url><loc>{SITE}/profit</loc></url>\n'
sm += f'<url><loc>{SITE}/shopping</loc></url>\n'
sm += f'<url><loc>{SITE}/about-the-data</loc></url>\n'
sm += f'<url><loc>{SITE}/bcnm</loc></url>\n'
sm += f'<url><loc>{SITE}/crafts</loc></url>\n'
for cf in sorted(os.listdir(os.path.join(ROOT, 'public', 'crafts'))):
    if cf.endswith('.html'):
        sm += f'<url><loc>{SITE}/crafts/{cf[:-5]}</loc></url>\n'
sm += f'<url><loc>{SITE}/gathering/</loc></url>\n'
for gp in ('mining', 'logging', 'harvesting', 'excavation', 'gardening', 'digging', 'fishing', 'clamming'):
    sm += f'<url><loc>{SITE}/gathering/{gp}</loc></url>\n'
sm += f'<url><loc>{SITE}/zone/</loc></url>\n'
for zf in sorted(os.listdir(os.path.join(ROOT, 'public', 'zone'))):
    if zf.endswith('.html') and zf != 'index.html':
        sm += f'<url><loc>{SITE}/zone/{zf[:-5]}</loc></url>\n'
for iid in qualifying:
    sm += f'<url><loc>{SITE}{item_urls[iid]}</loc></url>\n'
sm += '</urlset>\n'
with open(SITEMAP, 'w', encoding='utf-8') as f:
    f.write(sm)

print(f'Done: {len(qualifying)} item pages ({total_bytes/1024/1024:.1f} MB), sitemap.xml ({len(qualifying)+2} URLs)')
