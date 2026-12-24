/**
 * GET /api/voice-members?channelId=<id>
 * Headers: x-bot-token, x-guild-id
 *
 * Vercel Serverless Function — ดึงรายชื่อคนใน Voice Channel ผ่าน Discord REST API
 * (ไม่ใช้ discord.js Gateway เพราะ serverless รันค้างไม่ได้)
 */

const DISCORD_API = 'https://discord.com/api/v10';

function discordHeaders(token) {
  return {
    'Authorization': `Bot ${token}`,
    'Content-Type': 'application/json',
  };
}

async function discordFetch(url, token) {
  const res = await fetch(url, { headers: discordHeaders(token) });
  if (!res.ok) {
    let detail = '';
    try { detail = JSON.stringify(await res.json()); } catch (_) {}
    const err = new Error(`Discord API ${res.status} ${detail}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

function displayName(member) {
  const u = member?.user || {};
  return member?.nick || u.global_name || u.username || u.id;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-bot-token, x-guild-id');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const token     = req.headers['x-bot-token'];
  const guildId   = req.headers['x-guild-id'];
  const channelId = req.query.channelId;

  if (!token || !guildId || !channelId) {
    return res.status(400).json({ error: 'Missing token, x-guild-id header, or channelId query param' });
  }

  try {
    // ตรวจ token + guild ก่อน (ได้ error message ชัดเจน)
    await discordFetch(`${DISCORD_API}/guilds/${guildId}?with_counts=false`, token);

    // รายการ voice states ทั้ง guild แล้วกรองเฉพาะห้องที่สนใจ
    const voiceStates = await discordFetch(`${DISCORD_API}/guilds/${guildId}/voice-states`, token);

    const inChannel = (voiceStates || []).filter(v => v.channel_id === channelId);

    const members = await Promise.all(inChannel.map(async (v) => {
      const userId = v.user_id;
      if (v.member?.user) {
        return { userId, name: displayName(v.member) };
      }
      // voice state ไม่แนบ member มา → ดึงทีละคน
      try {
        const m = await discordFetch(`${DISCORD_API}/guilds/${guildId}/members/${userId}`, token);
        return { userId, name: displayName(m) };
      } catch (_) {
        return { userId, name: userId };
      }
    }));

    return res.status(200).json({ members, count: members.length });
  } catch (err) {
    const status = err.status || 500;
    let msg = err.message;
    if (err.status === 401) msg = 'Bot Token ไม่ถูกต้อง (401 Unauthorized)';
    if (err.status === 403) msg = 'Bot ไม่มีสิทธิ์เข้าถึง Guild/Channel นี้ (403 Forbidden) — เช็คว่าเชิญ Bot เข้า Server แล้ว';
    if (err.status === 404) msg = 'ไม่พบ Guild หรือ Channel ตาม ID ที่ระบุ (404)';
    return res.status(status).json({ error: msg });
  }
};
