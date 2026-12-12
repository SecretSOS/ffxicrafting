"""In-game map grid squares ("F-10") from server positions.

Each zone map is a 256-unit square split into a 15 x 15 grid (columns A-O, rows 1-15). A zone's
calibration gives the scale and origin that place a server x/z on that square; zones with several
maps (floors, wings) have one calibration per map, picked by world bounds.

Calibration data: mapgrid.json, from the craftbook addon's data/mapdata.lua (Frankie-hz), which takes
it from the Libra addon (Montijin) and Tako's mapdata. Same formula as craftbook's db.grid_ref.
Server positions: x east-west, y height, z north-south (the order in !pos comments).
"""
import json
import os
import re

_HERE = os.path.dirname(os.path.abspath(__file__))
_SPAN, _CELLS = 256.0, 15

with open(os.path.join(_HERE, 'mapgrid.json'), encoding='utf-8') as _f:
    _DATA = json.load(_f)
_MAPS = {int(k): v for k, v in _DATA['maps'].items()}


def _norm(name):
    return re.sub(r'[^a-z0-9]', '', str(name).lower())


_ZONE_IDS = {_norm(n): i for n, i in _DATA['zones'].items()}
# Short names used around the code base.
for _alias, _full in (('metalworks', 'Metalworks'), ('carpenterslanding', "Carpenters' Landing")):
    if _norm(_full) in _ZONE_IDS:
        _ZONE_IDS.setdefault(_alias, _ZONE_IDS[_norm(_full)])


def zone_id(zone):
    """Zone id from an id, a zone name ("Northern San d'Oria") or an LSB folder name ("Northern_San_dOria")."""
    if zone is None:
        return None
    if isinstance(zone, int) or str(zone).isdigit():
        return int(zone)
    return _ZONE_IDS.get(_norm(zone))


def _within(m, x, y, z):
    return ((m.get('xlo') is None or x >= m['xlo']) and (m.get('xhi') is None or x <= m['xhi']) and
            (m.get('ylo') is None or y >= m['ylo']) and (m.get('yhi') is None or y <= m['yhi']) and
            (m.get('zlo') is None or z >= m['zlo']) and (m.get('zhi') is None or z <= m['zhi']))


def grid_ref(zone, x, z, y=None):
    """'F-10', or 'F-10, Map 2' in zones with several maps. None when the zone has no calibration."""
    maps = _MAPS.get(zone_id(zone))
    if not maps or x is None or z is None:
        return None
    m = maps[0]
    for cand in maps:
        if _within(cand, x, y or 0, z):
            m = cand
            break
    if not m.get('s'):
        return None
    cell = _SPAN / _CELLS
    col = max(0, min(_CELLS - 1, int((m['x'] + x * m['s']) // cell)))
    row = max(1, min(_CELLS, int((m['y'] - z * m['s']) // cell) + 1))
    ref = f'{chr(65 + col)}-{row}'
    if len(maps) > 1:
        ref += f', Map {int(m.get("lvl", 0)) + 1}'
    return ref


# NPC vendor positions from the craftbook data (server files), keyed by normalized name + zone id.
with open(os.path.join(_HERE, 'npc_positions.json'), encoding='utf-8') as _f:
    _NPC = {}
    for _k, _v in json.load(_f)['npcs'].items():
        _n, _z = _k.rsplit('|', 1)
        _NPC[(_norm(_n), int(_z))] = _v


def npc_grid(npc, zone):
    """Grid '(F-10)' for a vendor NPC in a zone from its server position, or '' when unknown."""
    zid = zone_id(zone)
    p = _NPC.get((_norm(npc), zid))
    if not p:
        return ''
    ref = grid_ref(zid, p[0], p[2], p[1])
    return f'({ref})' if ref else ''


_ZONE_NAMES = {i: n for n, i in _DATA['zones'].items()}


def npc_place(npc):
    """(zone name, '(F-10)') for a vendor NPC known by name alone, when the name is in one zone only."""
    hits = [(z, p) for (n, z), p in _NPC.items() if n == _norm(npc)]
    if len(hits) != 1:
        return None
    z, p = hits[0]
    ref = grid_ref(z, p[0], p[2], p[1])
    zname = _ZONE_NAMES.get(z, '').replace('San Doria', "San d'Oria").replace('Chateau Doraguille', "Chateau d'Oraguille")
    return zname, (f'({ref})' if ref else '')
