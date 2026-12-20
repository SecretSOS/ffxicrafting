#!/usr/bin/env python3
"""Generate public/index.html — FFXI Crafting homepage."""
import json, os
from html import escape
from page_template import full_page

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT  = os.path.join(ROOT, 'public', 'index.html')

LSB_COMMIT = '73cb1ffc605b26f554682778a4c9bd406feffdef'

CUSTOM_CSS = '''\
.tag{color:var(--ink-soft);max-width:62ch;margin:0 0 1.2em;font-size:1.05rem}
h1{font-size:clamp(2.1rem,5vw,3.2rem)}
h2{border-left:none;padding-left:0}
.hero-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:1.2em}
.tool-card{display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px 16px 12px;text-decoration:none;color:inherit;transition:border-color .15s,box-shadow .15s}
.tool-card:hover{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent);text-decoration:none}
.tool-card .tc-head{display:flex;align-items:center;gap:10px;margin:0 0 6px}
.tool-card .tc-icon{width:24px;height:24px;color:var(--accent);opacity:.85;flex-shrink:0}
.tool-card h3{font-family:var(--font-display);font-weight:600;font-size:1.05rem;margin:0}
.tool-card p{margin:0;color:var(--ink-soft);font-size:.82rem;line-height:1.45;flex:1}
.tool-card .tc-cta{display:none}
.data-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:1em}
.data-card{display:block;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:16px 18px;text-decoration:none;color:inherit;transition:border-color .15s}
.data-card:hover{border-color:var(--accent);text-decoration:none}
.data-card h3{font-family:var(--font-display);font-weight:600;font-size:1rem;margin:0 0 .2em}
.data-card p{margin:0;color:var(--ink-faint);font-size:.82rem;line-height:1.45}
.source-note{margin-top:1.4em;padding:14px 18px;border-radius:8px;background:color-mix(in srgb,var(--bg) 92%,var(--accent));border:1px solid var(--border)}
.source-note p{color:var(--ink-soft);font-size:.88rem;margin:0;line-height:1.5}
.wip-banner{display:flex;align-items:center;gap:24px;margin:0 0 1.4em}
.wip-banner img{max-width:240px;width:100%;height:auto;border-radius:12px;background:#fff;padding:6px;flex-shrink:0}
.wip-banner .wip-text{font-size:.9rem;color:var(--ink-soft);line-height:1.55}
.badge-new{display:inline-block;background:#e63946;color:#fff;font-size:.65rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:2px 7px;border-radius:4px;margin-left:8px;vertical-align:middle;animation:badge-pulse 2s ease-in-out infinite}
@keyframes badge-pulse{0%,100%{opacity:1}50%{opacity:.6}}
.updates-list{display:flex;flex-direction:column;gap:1px}
.update-entry{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--border)}
.update-entry:last-child{border-bottom:none}
.update-date{flex-shrink:0;font-size:.78rem;color:var(--ink-faint);font-variant-numeric:tabular-nums;min-width:7em;padding-top:2px}
.update-body strong{font-size:.92rem}
.update-body p{margin:4px 0 0;font-size:.84rem;color:var(--ink-soft);line-height:1.45}
.update-tags{display:flex;gap:5px;margin-top:6px;flex-wrap:wrap}
.update-tag{font-size:.68rem;padding:1px 7px;border-radius:4px;background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent);font-weight:600;letter-spacing:.03em}
.hm-welcome{position:relative;border-left:4px solid var(--accent)}
.hm-toggle{position:absolute;top:14px;right:14px;width:30px;height:30px;border-radius:7px;border:1px solid var(--frame);background:var(--bg);color:var(--ink);cursor:pointer;font-size:.9rem}
.hm-welcome.min .hm-wbody{display:none}
.hm-welcome.min .hm-h{margin:0}
.hm-wbody p{max-width:78ch;line-height:1.55;margin:.5em 0}
.hm-h{font-family:var(--font-display);font-weight:400;font-size:1.5rem;margin:0 0 .5em;padding-right:40px}
.hm-h3{font-family:var(--font-display);font-weight:400;font-size:1.15rem;margin:0 0 .4em}
.hm-sub{font-family:var(--font-body);font-size:.85rem;color:var(--ink-faint);margin-left:8px}
.hm-dim{color:var(--ink-faint)}
.hm-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 14px}
.hm-head a{font-size:.88rem}
.hm-crafts{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px}
.hm-craft{display:flex;flex-direction:column;gap:5px;padding:9px 11px;border-radius:10px;background:var(--bg);border:1px solid var(--border)}
.hm-craft:focus-within{border-color:var(--c);box-shadow:0 0 0 1px var(--c)}
.hm-craft .nm{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;color:var(--ink-soft)}
.hm-craft .dot{width:8px;height:8px;border-radius:50%;background:var(--c)}
.hm-craft input{width:100%;box-sizing:border-box;background:transparent;border:none;color:var(--ink);font:600 1.4rem var(--font-mono);padding:0}
.hm-craft .bar{height:4px;border-radius:2px;background:var(--border);overflow:hidden}.hm-craft .bar i{display:block;height:100%;background:var(--c)}
.hm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:0 0 1.4em;align-items:start}
.hm-col{display:flex;flex-direction:column;gap:16px}
.hm-card{background:var(--surface);border:1px solid var(--border);border-top:4px solid var(--c);border-radius:12px;padding:14px 16px}
.hm-card .k{font:700 11px var(--font-mono);letter-spacing:.1em;text-transform:uppercase;color:var(--c)}
.hm-card .big{font:800 1.55rem var(--font-mono);margin:4px 0 8px;line-height:1.2}
.hm-card .row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px dashed var(--border);font-size:.9rem}
.hm-card .row:last-of-type{border-bottom:none}
.hm-card .gdot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:7px}
.hm-it{color:var(--gold);font-weight:700}
.hm-foot{margin:8px 0 0;font-size:.85rem}
.hm-btn{display:inline-block;background:var(--accent);color:#1a1206!important;font-weight:700;padding:9px 15px;border-radius:10px;text-decoration:none}
.hm-latest p{margin:0;color:var(--ink-soft);line-height:1.5;font-size:.92rem}
@media(max-width:1000px){.hm-crafts{grid-template-columns:repeat(4,minmax(0,1fr))}.hm-grid{grid-template-columns:1fr}}
@media(max-width:520px){.hm-crafts{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.wip-banner{flex-direction:column;text-align:center}.wip-banner img{max-width:200px}.update-entry{flex-direction:column;gap:2px}.update-date{min-width:0}}'''

BODY = '''\
 <section class="panel pad hm-welcome" id="hmWelcome">
  <button type="button" class="hm-toggle" id="hmWelcomeToggle" aria-expanded="true" aria-controls="hmWelcomeBody" title="Minimize">&#9662;</button>
  <h2 class="hm-h">Welcome to FFXI Crafting <span class="hm-sub">for the Phoenix era-75 server</span></h2>
  <div class="hm-wbody" id="hmWelcomeBody">
   <p>The idea of this site is to give people an ad-free modern site for this amazing MMO: free tools and guides built from Phoenix's own server data, to help new and old players understand what they are doing and make the most gil they can. This site only costs me hosting, and I will not be putting ads on it, ever.</p>
   <p>This page is yours. Put in your craft levels below and the Crafting Recipes and Crafting Planner pages use them. Your timers and your chocobo show up here too, saved in your browser.</p>
   <p class="hm-dim">In-game: <strong style="color:#e63946">Secrets</strong> (main) <strong style="color:#e63946">Secret</strong> (alt) &mdash; Phoenix XI. Send errors &amp; ideas to <strong style="color:#e63946">SECRETSOS</strong> on Discord. Any donations are welcome and appreciated: <a href="https://buymeacoffee.com/ffxicrafting" target="_blank" rel="noopener">Buy Me a Coffee</a>.</p>
   <p class="hm-dim" style="font-size:.85rem">Seen it? Click &#9662; at the top of this box to minimize it.</p>
  </div>
 </section>

 <section class="panel pad">
  <div class="hm-head"><h2 class="hm-h">Your crafts <span class="hm-sub">type your levels once; the recipe and planner pages use them</span></h2><a href="/planner">Open the Planner &rarr;</a></div>
  <div class="hm-crafts" id="hmCrafts"></div>
 </section>

 <div class="hm-grid">
  <section class="hm-card" id="hmTimers" style="--c:#7fd2ff"></section>
  <div class="hm-col">
   <section class="hm-card" id="hmChoco" style="--c:#fdd835"></section>
   <section class="panel pad hm-latest">
    <h3 class="hm-h3">Recent update <span class="hm-sub">{latest_title}</span></h3>
    <p>{latest_desc} <a href="/changelog">All updates &rarr;</a></p>
   </section>
  </div>
 </div>

 <section class="panel pad">
  <h2>Recent Updates</h2>
  <div class="updates-list">
{updates}
  </div>
  <p style="margin-top:1em;font-size:.85rem"><a href="/changelog">View full changelog &rarr;</a></p>
 </section>
 <script src="/home.js" defer></script>
'''


def _build_updates(limit=8):
    cl_path = os.path.join(ROOT, 'public', 'data', 'changelog.json')
    with open(cl_path, encoding='utf-8') as f:
        entries = json.load(f)
    rows = []
    for e in entries[:limit]:
        tags = ''.join(f'<span class="update-tag">{escape(t)}</span>' for t in e.get('tags', []))
        rows.append(
            f'   <div class="update-entry">'
            f'<span class="update-date">{escape(e["date"])}</span>'
            f'<div class="update-body"><strong>{escape(e["title"])}</strong>'
            f'<p>{escape(e["desc"])}</p>'
            f'<div class="update-tags">{tags}</div></div></div>'
        )
    return '\n'.join(rows)



def _latest():
    cl_path = os.path.join(ROOT, 'public', 'data', 'changelog.json')
    with open(cl_path, encoding='utf-8') as f:
        e = json.load(f)[0]
    desc = e['desc']
    if len(desc) > 220:   # first sentences that fit, else a clean word break
        part = desc[:220]
        desc = part[:part.rfind('. ') + 1] if part.rfind('. ') > 60 else part[:part.rfind(' ')] + '…'
    return {'latest_title': escape(e['title']), 'latest_desc': escape(desc)}

page = full_page(
    title='FFXI Crafting Tools — calculator, profit finder, guides for era-75',
    description='FFXI era-75 crafting calculator, profit finder, and reference tools. Data pulled from the LandSandBoat server source.',
    og_url='https://ffxicrafting.com/',
    body_html=BODY.format(updates=_build_updates(), **_latest()),
    active='',
    crumbs=None,
    lsb_commit=LSB_COMMIT,
    extra_css=CUSTOM_CSS,
)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    f.write(page)

size = os.path.getsize(OUT)
print(f'Generated {OUT} ({size/1024:.0f} KB)')
