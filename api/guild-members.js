/**
 * GET /api/guild-members
 * Headers: x-bot-token, x-guild-id
 *
 * Vercel Serverless Function — ดึงรายชื่อสมาชิกทั้ง Guild ผ่าน Discord REST API
 */

const DISCORD_API = 'https://discord.com/api/v10';

async function discordFetch(url, token) {
  const res = await fetch(url, {
    headers: {
      'Authorization': `Bot ${token}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) {
    let detail = '';
    try { detail = JSON.stringify(await res.json()); } catch (_) {}
    const err = new Error(`Discord API ${res.status} ${detail}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-bot-token, x-guild-id');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const token   = req.headers['x-bot-token'];
  const guildId = req.headers['x-guild-id'];

  if (!token || !guildId) {
    return res.status(400).json({ error: 'Missing token or x-guild-id header' });
  }

  try {
    const all = [];
    let after = null;

    // แบ่งหน้าสูงสุด 5 หน้า (สูงสุด ~5000 คน)
    for (let page = 0; page < 5; page++) {
      const url = `${DISCORD_API}/guilds/${guildId}/members?limit=1000` + (after ? `&after=${after}` : '');
      const batch = await discordFetch(url, token);
      if (!Array.isArray(batch) || batch.length === 0) break;
      all.push(...batch);
      if (batch.length < 1000) break;
      after = batch[batch.length - 1].user.id;
    }

    const members = all
      .filter(m => !m.user?.bot)
      .map(m => ({
        userId: m.user?.id,
        name: m.nick || m.user?.global_name || m.user?.username || m.user?.id,
      }));

    return res.status(200).json({ members, count: members.length });
  } catch (err) {
    const status = err.status || 500;
    let msg = err.message;
    if (err.status === 401) msg = 'Bot Token ไม่ถูกต้อง (401 Unauthorized)';
    if (err.status === 403) msg = 'Bot ไม่มีสิทธิ์เข้าถึง Guild นี้ (403 Forbidden) — เช็คว่าเชิญ Bot เข้า Server แล้ว';
    return res.status(status).json({ error: msg });
  }
};
