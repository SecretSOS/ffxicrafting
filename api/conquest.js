// Live conquest standings for /conquest and the members page, straight from Phoenix's API.
// Phoenix's /conquest needs a logged-in session, so the cookie lives in the PHOENIX_COOKIE env var
// (Vercel project settings, never in the repo). Only the race results go out: no account data.
// Vercel's CDN keeps each answer for 5 minutes, so Phoenix sees at most one call per 5 minutes per edge region.
const API = 'https://api.phoenix-xi.com/api/v1/conquest';
const NATIONS = ["San d'Oria", 'Bastok', 'Windurst', 'Beastmen'];
const KEYS = ['sandoria', 'bastok', 'windurst'];
const REGIONS = [
  ['ronfaure', 'Ronfaure'], ['zulkheim', 'Zulkheim'], ['norvallen', 'Norvallen'],
  ['gustaberg', 'Gustaberg'], ['derfland', 'Derfland'], ['sarutabaruta', 'Sarutabaruta'],
  ['kolshushu', 'Kolshushu'], ['aragoneu', 'Aragoneu'], ['fauregandi', 'Fauregandi'],
  ['valdeaunia', 'Valdeaunia'], ['qufim_island', 'Qufim Island'], ['litelor', "Li'Telor"],
  ['kuzotz', 'Kuzotz'], ['vollbow', 'Vollbow'], ['elshimo_lowlands', 'Elshimo Lowlands'],
  ['elshimo_uplands', 'Elshimo Uplands'], ['tulia', "Tu'Lia"], ['movalpolos', 'Movalpolos'],
  ['tavnazian_archipelago', 'Tavnazian Archipelago'],
];

function fail(res, code, msg) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'max-age=60');   // don't hammer Phoenix while it's failing
  res.status(code).json({ error: msg });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return fail(res, 405, 'Method not allowed');
  const cookie = process.env.PHOENIX_COOKIE;
  if (!cookie) return fail(res, 503, 'Live feed not configured');
  let data;
  try {
    const r = await fetch(API, {
      headers: {
        Accept: 'application/json', Cookie: cookie.trim(),
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: 'https://phoenix-xi.com/', Origin: 'https://phoenix-xi.com',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (r.status === 401 || r.status === 403) return fail(res, 502, 'Live feed login expired');
    if (!r.ok) return fail(res, 502, 'Phoenix HTTP ' + r.status);
    data = ((await r.json()) || {}).data || {};
  } catch (e) {
    return fail(res, 502, 'Phoenix unreachable');
  }
  const regions = [];
  for (const x of data.regions || []) {
    const id = x.regionId;
    if (!(id >= 0 && id < REGIONS.length)) continue;
    const inf = x.influences || {};
    const week = {};
    NATIONS.slice(0, 3).forEach((n, i) => { week[n] = parseInt(inf[KEYS[i]] || 0, 10) || 0; });
    let leader = null;
    if (Object.values(week).some((v) => v)) leader = Object.keys(week).reduce((a, b) => (week[b] > week[a] ? b : a));
    const ctl = x.regionControl;
    regions.push({ key: REGIONS[id][0], name: REGIONS[id][1],
      owner: Number.isInteger(ctl) && ctl >= 0 && ctl < 4 ? NATIONS[ctl] : null,
      week, leader, mobKills: x.mobKills, homepoints: x.playerHomepoints });
  }
  if (!regions.length) return fail(res, 502, 'Phoenix returned no regions');
  const counts = {};
  NATIONS.slice(0, 3).forEach((n) => { counts[n] = regions.filter((r) => r.owner === n).length; });
  const rank = {};
  Object.keys(counts).forEach((n) => { rank[n] = 1 + Object.keys(counts).filter((m) => counts[m] > counts[n]).length; });
  const now = Math.floor(Date.now() / 1000);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.setHeader('Vercel-CDN-Cache-Control', 'max-age=300, stale-while-revalidate=60');
  res.status(200).json({ live: true, publishedAt: now, fetchedAt: now, counts, rank, regions });
};
