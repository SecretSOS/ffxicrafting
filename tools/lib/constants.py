"""Shared constants for ffxicrafting build scripts and PowerTool.

Single source of truth for craft names, guild hours, NPC mappings, and era tags.
Every build script and tool imports from here instead of defining its own copy.
"""

CRAFTS = ['wood', 'smith', 'gold', 'cloth', 'leather', 'bone', 'alchemy', 'cook']

CRAFT_NAMES = {
    'wood': 'Woodworking', 'smith': 'Smithing', 'gold': 'Goldsmithing',
    'cloth': 'Clothcraft', 'leather': 'Leathercraft', 'bone': 'Bonecraft',
    'alchemy': 'Alchemy', 'cook': 'Cooking',
}

CRAFT_KEYS = {v: k for k, v in CRAFT_NAMES.items()}

ERA_TAGS = ('ROTZ', 'COP', 'TOAU', 'WOTG')
ERA_SQL = "('ROTZ','COP','TOAU','WOTG')"

GUILD_HOURS = {
    'wood':     (6,  21, 'Firesday'),
    'smith':    (8,  23, 'Earthsday'),
    'gold':     (8,  23, 'Iceday'),
    'cloth':    (6,  21, 'Firesday'),
    'leather':  (3,  18, 'Iceday'),
    'bone':     (8,  23, 'Windsday'),
    'alchemy':  (8,  23, 'Iceday'),
    'cook':     (5,  20, 'Darksday'),
    'fish':     (3,  18, 'Lightningsday'),
}

# Guild shop NPCs: craft from each NPC script's header ("Guild Merchant NPC: Cooking Guild", Tenshodo for the
# Tenshodo merchants), zone from its scripts/zones folder, x/z from its !pos line (or the craftbook data when the
# script has none). Regenerated 2026-12-11: the earlier table had the crafts and some zones on the wrong NPCs.
GUILD_NPC_MAP = {
    'Achika': 'tenshodo',
    'Akamafula': 'tenshodo',
    'Amalasanda': 'tenshodo',
    'Amulya': 'smith',
    'Babubu': 'fish',
    'Beugungel': 'wood',
    'Bornahn': 'gold',
    'Cauzeriste': 'wood',
    'Cehn_Teyohngo': 'fish',
    'Celestina': 'gold',
    'Chaupire': 'wood',
    'Chomo_Jinjahl': 'cook',
    'Cletae': 'leather',
    'Dehbi_Moshal': 'wood',
    'Doggomehr': 'smith',
    'Gathweeda': 'alchemy',
    'Gibol': 'cloth',
    'Graegham': 'fish',
    'Jabbar': 'tenshodo',
    'Jidwahn': 'fish',
    'Jirokichi': 'tenshodo',
    'Kamilah': 'smith',
    'Kopopo': 'cook',
    'Kueh_Igunahmori': 'leather',
    'Kuzah_Hpirohpon': 'cloth',
    'Lokhong': 'fish',
    'Lucretia': 'smith',
    'Maymunah': 'alchemy',
    'Mendoline': 'fish',
    'Mep_Nhapopoluko': 'fish',
    'Meriri': 'cloth',
    'Mololo': 'smith',
    'Ndego': 'smith',
    'Odoba': 'alchemy',
    'Pashi_Maccaleh': 'fish',
    'Rajmonda': 'fish',
    'Retto-Marutto': 'bone',
    'Shih_Tayuun': 'bone',
    'Silver_Owl': 'tenshodo',
    'Taten-Bilten': 'cloth',
    'Teerth': 'gold',
    'Tilala': 'cloth',
    'Tsutsuroon': 'tenshodo',
    'Vicious_Eye': 'smith',
    'Visala': 'gold',
    'Vuliaie': 'tenshodo',
    'Wahnid': 'fish',
    'Wahraga': 'alchemy',
    'Yabby_Tanmikey': 'gold',
    'Yahliq': 'fish',
}

GUILD_NPC_LOCATIONS = {
    'Achika':           ('tenshodo', 'Norg'                            , '1.3, 19.3'),
    'Akamafula':        ('tenshodo', 'Lower Jeuno'                     , '28.5, -46.7'),
    'Amalasanda':       ('tenshodo', 'Lower Jeuno'                     , '28.1, -44.8'),
    'Amulya':           ('smith'   , 'Metalworks'                      , '-106.1, -24.6'),
    'Babubu':           ('fish'    , 'Port Windurst'                   , '-175.2, 70.4'),
    'Beugungel':        ('wood'    , 'Carpenters Landing'              , '-333.7, 475.6'),
    'Bornahn':          ('gold'    , 'Al Zahbi'                        , '46.0, -42.7'),
    'Cauzeriste':       ('wood'    , "Northern San d'Oria"             , '-175.9, 280.3'),
    'Cehn_Teyohngo':    ('fish'    , 'Open sea route to Al Zahbi'      , '5.0, -12.0'),
    'Celestina':        ('gold'    , 'Mhaura'                          , '-37.6, 75.7'),
    'Chaupire':         ('wood'    , "Northern San d'Oria"             , '-174.5, 281.9'),
    'Chomo_Jinjahl':    ('cook'    , 'Windurst Waters'                 , '-105.1, 73.8'),
    'Cletae':           ('leather' , "Southern San d'Oria"             , '-189.1, 14.4'),
    'Dehbi_Moshal':     ('wood'    , 'Al Zahbi'                        , '-71.6, -57.5'),
    'Doggomehr':        ('smith'   , "Northern San d'Oria"             , '-193.9, 162.0'),
    'Gathweeda':        ('alchemy' , 'Aht Urhgan Whitegate'            , '-81.3, 140.3'),
    'Gibol':            ('cloth'   , 'Selbina'                         , '13.6, 8.6'),
    'Graegham':         ('fish'    , 'Selbina'                         , '-12.4, 8.7'),
    'Jabbar':           ('tenshodo', 'Port Bastok'                     , '-99.7, 26.0'),
    'Jidwahn':          ('fish'    , 'Silver Sea route to Nashmau'     , '5.0, -12.0'),
    'Jirokichi':        ('tenshodo', 'Norg'                            , '-1.5, 18.8'),
    'Kamilah':          ('smith'   , 'Mhaura'                          , '-64.3, 35.3'),
    'Kopopo':           ('cook'    , 'Windurst Waters'                 , '-103.9, 74.3'),
    'Kueh_Igunahmori':  ('leather' , "Southern San d'Oria"             , '-194.8, 13.1'),
    'Kuzah_Hpirohpon':  ('cloth'   , 'Windurst Woods'                  , '-80.1, -127.7'),
    'Lokhong':          ('fish'    , 'Ship bound for Mhaura Pirates'   , '1.8, -9.0'),
    'Lucretia':         ('smith'   , "Northern San d'Oria"             , '-193.7, 159.4'),
    'Maymunah':         ('alchemy' , 'Bastok Mines'                    , '108.7, -3.1'),
    'Mendoline':        ('fish'    , 'Selbina'                         , '-13.6, 10.9'),
    'Mep_Nhapopoluko':  ('fish'    , 'Bibiki Bay'                      , '464.4, 752.7'),
    'Meriri':           ('cloth'   , 'Windurst Woods'                  , '-76.5, -128.3'),
    'Mololo':           ('smith'   , 'Mhaura'                          , '-64.3, 34.1'),
    'Ndego':            ('smith'   , 'Al Zahbi'                        , '-37.2, -33.9'),
    'Odoba':            ('alchemy' , 'Bastok Mines'                    , '108.5, 1.1'),
    'Pashi_Maccaleh':   ('fish'    , 'Open sea route to Mhaura'        , '5.0, -12.0'),
    'Rajmonda':         ('fish'    , 'Ship bound for Selbina Pirates'  , '1.8, -9.0'),
    'Retto-Marutto':    ('bone'    , 'Windurst Woods'                  , '-6.1, -132.6'),
    'Shih_Tayuun':      ('bone'    , 'Windurst Woods'                  , '-3.1, -131.4'),
    'Silver_Owl':       ('tenshodo', 'Port Bastok'                     , '-99.2, 23.3'),
    'Taten-Bilten':     ('cloth'   , 'Al Zahbi'                        , '71.6, -56.9'),
    'Teerth':           ('gold'    , 'Bastok Markets'                  , '-205.2, -56.5'),
    'Tilala':           ('cloth'   , 'Selbina'                         , '14.3, 10.3'),
    'Tsutsuroon':       ('tenshodo', 'Nashmau'                         , '-15.2, 31.4'),
    'Vicious_Eye':      ('smith'   , 'Metalworks'                      , '-106.1, -28.8'),
    'Visala':           ('gold'    , 'Bastok Markets'                  , '-202.0, -56.8'),
    'Vuliaie':          ('tenshodo', 'Norg'                            , '-24.3, -19.6'),
    'Wahnid':           ('fish'    , 'Aht Urhgan Whitegate'            , '-31.7, -94.9'),
    'Wahraga':          ('alchemy' , 'Aht Urhgan Whitegate'            , '-76.8, 140.3'),
    'Yabby_Tanmikey':   ('gold'    , 'Mhaura'                          , '-36.5, 76.8'),
    'Yahliq':           ('fish'    , 'Silver Sea route to Al Zahbi'    , '5.0, -12.0'),
}
