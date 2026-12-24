# 🎄 สอยดาวคริสต์มาส & กาชาปอง

เว็บแอปพลิเคชันสำหรับจัดกิจกรรมสอยดาวคริสต์มาสและกาชาปองสุ่มรายชื่อ  
ใช้งานได้ทันทีโดยเปิดไฟล์ `index.html` ในเบราว์เซอร์

---

## ✨ ฟีเจอร์

| ฟีเจอร์ | รายละเอียด |
|---|---|
| 🌟 สอยดาว | คลิกดาว/กล่องของขวัญบนต้นคริสต์มาส เพื่อเปิดรางวัล |
| 🎁 ระบบรางวัล | เพิ่ม/ลบ/แก้ไขรางวัลได้ ระบบสุ่มผูกดาวกับรางวัลอัตโนมัติ |
| 🎰 กาชาปอง | ตู้กาชาปองหมุนสุ่มรายชื่อ ใส่รายชื่อเองหรือดึงจาก Discord |
| 🔗 Discord | เชื่อมต่อ Discord Bot ดึงรายชื่อคนในห้องเสียง |
| 📜 ประวัติ | บันทึกทุกการสอย Export เป็น CSV ได้ |
| 💾 LocalStorage | ข้อมูลไม่หายเมื่อรีเฟรชหน้า |

---

## 🚀 วิธีใช้งาน

### เปิดแบบง่าย (ไม่ใช้ Discord)
1. เปิดไฟล์ `index.html` ในเบราว์เซอร์ (Chrome/Edge แนะนำ)
2. ไปที่แท็บ **⚙️ จัดการรางวัล** เพิ่มรางวัลตามต้องการ
3. กด **บันทึก & สร้างต้นคริสต์มาสใหม่**
4. กลับมาที่แท็บ **🌟 สอยดาว** แล้วเริ่มเล่นได้เลย!

### เปิดพร้อม Discord Integration
1. ติดตั้ง Node.js (https://nodejs.org)
2. เปิด Terminal ในโฟลเดอร์นี้ แล้วรัน:
   ```
   npm install
   node server.js
   ```
3. เปิด `index.html` ในเบราว์เซอร์ หรือเข้า `http://localhost:3001/`
4. ไปที่แท็บ **🎰 กาชาปอง** → กรอก Discord Bot Token, Guild ID, Channel ID
5. กด **📡 ดึงรายชื่อจาก Discord**

---

## ⚙️ การตั้งค่า Discord Bot

### สร้าง Bot Token
1. ไปที่ [Discord Developer Portal](https://discord.com/developers/applications)
2. สร้าง Application ใหม่ → ไปที่ Bot → Copy Token
3. เปิด Privileged Gateway Intents:  
   - ✅ SERVER MEMBERS INTENT  
   - ✅ VOICE STATES INTENT  
4. เชิญ Bot เข้า Server ด้วย Permission: `View Channels` + `Connect`

### หา Guild ID และ Channel ID
- เปิด Discord → Settings → Advanced → เปิด **Developer Mode**
- คลิกขวาที่ Server → Copy ID (Guild ID)
- คลิกขวาที่ Voice Channel → Copy ID (Channel ID)

---

## ☁️ Deploy ไป Vercel

โปรเจกต์นี้ deploy เป็นเว็บ static (`index.html`) + Serverless Functions (โฟลเดอร์ `api/`) ได้ทันที:

1. Push โค้ดขึ้น GitHub repo นี้
2. ที่ [vercel.com](https://vercel.com) → **Add New → Project** → เลือก repo `soydawchristmas`
3. Framework Preset: **Other** (ไม่ต้องตั้ง Build Command / Output Directory — มี `vercel.json` กำหนดไว้แล้ว)
4. กด **Deploy**

หลัง deploy เสร็จ:
- หน้าเว็บ: `https://<project>.vercel.app/`
- ดึงรายชื่อ Discord: `https://<project>.vercel.app/api/voice-members?channelId=<id>` (Headers: `x-bot-token`, `x-guild-id`)

หมายเหตุ: ฟังก์ชัน `api/` ใช้ Discord REST API โดยตรง (ไม่ต้องเปิด Privileged Intents ก็ดึง voice states ผ่าน REST ได้) ส่วน `server.js` จะยังใช้สำหรับรัน local เท่านั้น

---

## 📁 โครงสร้างไฟล์

```
สอยดาวคริสต์มาส/            (repo / deployment)
├── index.html       ← เว็บแอปหลัก (static — Vercel serve ที่ "/" อัตโนมัติ)
├── tree.png         ← รูปต้นคริสต์มาส
├── api/             ← Vercel Serverless Functions (Discord REST)
├── vercel.json      ← ตั้งค่า deploy เป็น static + functions
└── README.md        ← คู่มือนี้

ไฟล์ local-only (ไม่อยู่ใน repo เพื่อไม่ให้ Vercel detect เป็น Express backend):
├── server.js        ← Discord Proxy สำหรับรัน local
└── package.json      ← dependencies ของ server.js
```

> หากโคลน repo ใหม่แล้วต้องการรัน local server: สร้าง `package.json` เองแล้วรัน
> `npm init -y` → `npm install express cors discord.js` → `node server.js`

---

## 🎨 ธีมสี

| สี | Hex | ใช้สำหรับ |
|---|---|---|
| เขียวสนเข้ม | `#165B33` | พื้นหลัง, ต้นไม้ |
| แดงคริสต์มาส | `#BB2528` | ปุ่ม, ตกแต่ง |
| ทอง | `#F8B229` | หัวข้อ, ดาว, ตกแต่ง |
| พื้นหลัง | `#0A1A0F` | Dark background |
