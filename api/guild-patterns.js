// Today's guild point turn-ins for /timers, from Phoenix's public guild-patterns endpoint.
// The browser can't read Phoenix's API directly (no CORS), so this passes it through.
// The list changes once a day at Japan midnight (guildutils.cpp UpdateGuildPointsPattern), so Vercel's CDN keeps
// each answer for up to 30 minutes, and never past the next Japan midnight: Phoenix sees very few calls.
const API = 'https://api.phoenix-xi.com/api/v1/server/guild-patterns';

function fail(res, code, msg) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'max-age=120');   // don't hammer Phoenix while it's failing
  res.status(code).json({ error: msg });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return fail(res, 405, 'Method not allowed');
  let data;
  try {
    const r = await fetch(API, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; ffxicrafting.com)' },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return fail(res, 502, 'Phoenix HTTP ' + r.status);
    data = ((await r.json()) || {}).data || {};
  } catch (e) {
    return fail(res, 502, 'Phoenix unreachable');
  }
  if (!Array.isArray(data.guilds) || !data.guilds.length) return fail(res, 502, 'Phoenix returned no guilds');
  const guilds = data.guilds.map((g) => ({
    guildId: g.guildId,
    ranks: (g.ranks || []).map((t) => ({
      rank: t.rank, rankName: t.rankName, itemId: t.itemId, itemName: t.itemName,
      points: t.points, maxPoints: t.maxPoints,
    })),
  }));
  const now = Math.floor(Date.now() / 1000);
  const toReset = 86400 - ((now + 9 * 3600) % 86400);          // seconds to the next Japan midnight
  const ttl = Math.max(30, Math.min(1800, toReset - 30));
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.setHeader('Vercel-CDN-Cache-Control', 'max-age=' + ttl);
  res.status(200).json({ pattern: data.pattern, guilds, fetchedAt: now });
};
