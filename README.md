# IT Helpdesk Assistant (Responsive Web Chatbot)

เว็บแอปพลิเคชัน Chatbot แบบ Responsive สำหรับช่วยถาม-ตอบและแก้ปัญหาด้านเทคโนโลยีสารสนเทศและคอมพิวเตอร์ภายในองค์กร โดยใช้ **Gemini AI API** ผ่านฝั่ง Server อย่างปลอดภัย

## ฟีเจอร์หลัก

- ใช้งานได้ทันทีโดยไม่ต้อง Login รองรับทั้ง Desktop, Tablet และ Smartphone
- ถาม-ตอบแบบต่อเนื่องได้ (Multi-turn Conversation) โดยจำบริบทในแชตปัจจุบัน
- ปุ่มคำถามแนะนำ / คำถามพบบ่อย (FAQ Quick Prompts)
- แสดงผลคำตอบแบบ Markdown (ขั้นตอน, รายการ, บล็อกโค้ด) พร้อมปุ่มคัดลอกคำตอบ (Copy)
- ปุ่ม **ติดต่อฝ่าย IT** (เบอร์โทรภายใน, LINE Official, อีเมล)
- ปุ่มประเมินคำตอบ **👍 / 👎** (บันทึก Event Log ฝั่ง Server)
- รองรับ Light / Dark Mode

## การปรับแต่งข้อมูลองค์กรและช่องทางติดต่อ

แก้ไขได้ที่ไฟล์เดียว: [`src/config/app.config.ts`](src/config/app.config.ts)

- `appName`: ชื่อระบบที่แสดงบน Header
- `organizationName`: ชื่อองค์กร/หน่วยงาน
- `itContact`: เบอร์โทรศัพท์ภายใน, ลิงก์ LINE Official, อีเมล และเวลาทำการ
- `quickPrompts`: รายการปุ่มคำถามที่พบบ่อย

## การรันในเครื่อง (Local Development)

1. ติดตั้ง Dependencies:
   ```bash
   npm install
   ```
2. คัดลอกไฟล์ `.env.example` เป็น `.env.local`:
   ```bash
   copy .env.example .env.local
   ```
3. ใส่ค่า `GEMINI_API_KEY` ของคุณใน `.env.local` (ขอรับได้ที่ Google AI Studio):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
4. รันเซิร์ฟเวอร์สำหรับพัฒนา:
   ```bash
   npm run dev
   ```
   เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

## การตรวจสอบก่อน Deploy

```bash
npm run typecheck
npm run build
```

## การนำขึ้น GitHub และ Deploy ขึ้น Cloud (เช่น Vercel)

1. Push โค้ดขึ้น GitHub Repository:
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "Initial IT Helpdesk Chatbot MVP"
   git remote add origin https://github.com/seree999-dot/chatbotfrist.git
   git push -u origin main
   ```
2. เข้าเว็บ [Vercel](https://vercel.com) → กด **Add New Project** → เชื่อมกับ Repo `seree999-dot/chatbotfrist`
3. ตั้งค่า **Environment Variables** ใน Vercel:
   - `GEMINI_API_KEY` = API Key ของ Gemini
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite` (หรือรุ่นที่ต้องการ)
4. กด **Deploy**

## หมายเหตุด้านความปลอดภัย

- ระบบนี้ **ไม่มี Login** ตามความต้องการของเวอร์ชันแรก หาก Deploy ขึ้น Public URL ควรตั้งงบประมาณ/Quota Alert ใน Google AI Studio และพิจารณาเพิ่มระบบยืนยันตัวตน (SSO/Password Gate) หากต้องการจำกัดเฉพาะคนในองค์กรอย่างเข้มงวด
- ห้าม Commit ไฟล์ `.env` หรือ `.env.local` ขึ้น GitHub (`.gitignore` ได้ป้องกันไว้แล้ว)
