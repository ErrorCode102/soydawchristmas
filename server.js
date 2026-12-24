/**
 * server.js — Discord Bot Proxy Server
 * ======================================
 * รัน: node server.js
 * ต้องติดตั้ง: npm install express cors node-fetch
 *
 * Discord REST API ไม่มี endpoint voice-states แบบ list ตรงๆ
 * วิธีที่ใช้ได้จริงผ่าน REST:
 *   1. GET /guilds/{id} → มี voice_states[] ของสมาชิกที่อยู่ใน voice (ต้อง enable GUILD_VOICE_STATES intent)
 *      แต่ endpoint นี้ไม่ return voice_states ผ่าน REST
 *   2. วิธีที่ได้ผล: ใช้ Gateway (WebSocket) — ซับซ้อนเกินไปสำหรับ proxy
 *   3. ✅ วิธีที่ง่ายที่สุด: ใช้ discord.js เปิด client แล้วดึง channel.members
 *
 * server.js นี้ใช้ discord.js เพื่อดึงรายชื่อสมาชิกใน Voice Channel
 *
 * API endpoints:
 *   GET  /health
 *   GET  /api/voice-members?channelId=<id>   Headers: x-bot-token, x-guild-id
 *   GET  /api/guild-members                  Headers: x-bot-token, x-guild-id
 */

const express = require('express');
const cors    = require('cors');
const app     = express();
const PORT    = process.env.PORT || 3001;

app.use(cors({ origin: '*' }));
app.use(express.json());

/* ----------------------------------------------------------------
   Static — serve public/index.html ที่ "/"
   ป้องกัน "Cannot GET /" เมื่อเปิด http://localhost:3001/
---------------------------------------------------------------- */
const path = require('path');
app.use(express.static(path.join(__dirname, 'public')));

/* ----------------------------------------------------------------
   Discord.js client pool — cache client per token
---------------------------------------------------------------- */
let cachedClient  = null;
let cachedToken   = null;

async function getClient(token) {
  // ถ้า token เปลี่ยน ปิด client เก่า
  if (cachedClient && cachedToken !== token) {
    try { cachedClient.destroy(); } catch(_) {}
    cachedClient = null;
  }
  if (cachedClient) return cachedClient;

  // ลอง require discord.js
  let Client, GatewayIntentBits;
  try {
    ({ Client, GatewayIntentBits } = require('discord.js'));
  } catch(e) {
    throw new Error('ไม่พบ discord.js — รัน: npm install discord.js');
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildMembers,
    ],
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Login timeout (10s)')), 10000);
    client.once('ready', () => { clearTimeout(timer); resolve(); });
    client.once('error', (e) => { clearTimeout(timer); reject(e); });
    client.login(token).catch(reject);
  });

  cachedClient = client;
  cachedToken  = token;
  return client;
}

/* ----------------------------------------------------------------
   GET /api/voice-members?channelId=<id>
   ดึงรายชื่อสมาชิกที่อยู่ใน Voice Channel ขณะนั้น
---------------------------------------------------------------- */
app.get('/api/voice-members', async (req, res) => {
  const token     = req.headers['x-bot-token'];
  const guildId   = req.headers['x-guild-id'];
  const channelId = req.query.channelId;

  if (!token || !guildId || !channelId) {
    return res.status(400).json({ error: 'Missing token, x-guild-id header, or channelId query param' });
  }

  try {
    const client = await getClient(token);

    // Fetch guild (force cache refresh)
    const guild = await client.guilds.fetch(guildId);

    // Fetch the voice channel
    const channel = await guild.channels.fetch(channelId);
    if (!channel) {
      return res.status(404).json({ error: `ไม่พบ channel id: ${channelId}` });
    }
    if (!channel.isVoiceBased()) {
      return res.status(400).json({ error: 'Channel นี้ไม่ใช่ Voice Channel' });
    }

    // members ใน voice channel (ต้อง cache members ก่อน)
    await guild.members.fetch(); // fetch all members เพื่อให้ display name ถูกต้อง

    const members = [...channel.members.values()].map(m => ({
      name:   m.nickname || m.user.globalName || m.user.username,
      userId: m.user.id,
    }));

    return res.json({ members, count: members.length });

  } catch (err) {
    console.error('[voice-members]', err.message);
    return res.status(500).json({ error: err.message });
  }
});

/* ----------------------------------------------------------------
   GET /api/guild-members
   ดึงรายชื่อสมาชิกทั้งหมดใน Guild (สูงสุด 1000 คน)
---------------------------------------------------------------- */
app.get('/api/guild-members', async (req, res) => {
  const token   = req.headers['x-bot-token'];
  const guildId = req.headers['x-guild-id'];

  if (!token || !guildId) {
    return res.status(400).json({ error: 'Missing token or x-guild-id header' });
  }

  try {
    const client = await getClient(token);
    const guild  = await client.guilds.fetch(guildId);
    const membersCollection = await guild.members.fetch({ limit: 1000 });

    const members = [...membersCollection.values()]
      .filter(m => !m.user.bot)
      .map(m => ({
        name:   m.nickname || m.user.globalName || m.user.username,
        userId: m.user.id,
      }));

    return res.json({ members, count: members.length });

  } catch (err) {
    console.error('[guild-members]', err.message);
    return res.status(500).json({ error: err.message });
  }
});

/* ----------------------------------------------------------------
   GET /api/check-presence?channelId=<id>
   รับ body: { names: ["name1","name2",...] }
   ตรวจว่าแต่ละชื่ออยู่ในห้อง Voice หรือไม่
---------------------------------------------------------------- */
app.get('/api/check-presence', async (req, res) => {
  const token     = req.headers['x-bot-token'];
  const guildId   = req.headers['x-guild-id'];
  const channelId = req.query.channelId;

  if (!token || !guildId || !channelId) {
    return res.status(400).json({ error: 'Missing required params' });
  }

  try {
    const client  = await getClient(token);
    const guild   = await client.guilds.fetch(guildId);
    const channel = await guild.channels.fetch(channelId);
    if (!channel?.isVoiceBased()) {
      return res.status(400).json({ error: 'ไม่ใช่ Voice Channel' });
    }

    await guild.members.fetch();
    const inRoom = new Set(
      [...channel.members.values()].map(m =>
        m.nickname || m.user.globalName || m.user.username
      )
    );

    return res.json({ inRoom: [...inRoom], count: inRoom.size });

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

/* ----------------------------------------------------------------
   Health check
---------------------------------------------------------------- */
app.get('/health', (_, res) => res.json({ status: 'ok', port: PORT }));

/* ----------------------------------------------------------------
   Graceful shutdown
---------------------------------------------------------------- */
process.on('SIGINT', () => {
  if (cachedClient) cachedClient.destroy();
  process.exit(0);
});

if (process.env.VERCEL) {
  // บน Vercel: ถูกใช้เป็น function ที่ "/" — ส่ง app ออกไปแทนการเปิด port
  module.exports = app;
} else {
  app.listen(PORT, () => {
    console.log(`\n🎄 Discord Proxy Server รันอยู่ที่ http://localhost:${PORT}`);
    console.log('   ต้องติดตั้ง: npm install express cors discord.js');
    console.log('   GET /api/voice-members?channelId=<id>  (Headers: x-bot-token, x-guild-id)');
    console.log('   GET /api/guild-members                 (Headers: x-bot-token, x-guild-id)');
    console.log('   GET /health\n');
  });
}
