# 📱 PhoneLife — SillyTavern Extension

> ระบบโทรศัพท์จำลองแบบ Immersive สำหรับ SillyTavern  
> พร้อม Instagram · LINE · TikTok · Twitter · บันทึก · เพลง · สภาพอากาศ · เลี้ยงสัตว์

![Version](https://img.shields.io/badge/version-1.0.0-pink) ![SillyTavern](https://img.shields.io/badge/SillyTavern-compatible-purple)

---

## ✨ ฟีเจอร์

### 📱 แอพในโทรศัพท์
| แอพ | ฟีเจอร์ |
|-----|---------|
| 📸 **Instagram** | ดูโพสต์ · กดไลก์/บันทึก · ดูสตอรี่ · แชท DM กับ {{Char}} |
| 💬 **LINE** | แชท · โทรเสียง · วิดีโอคอล · แชร์พิกัด · ส่งไฟล์ |
| 🎵 **TikTok** | ดูวิดีโอ Feed · กดไลก์ · คอมเม้น |
| 🐦 **Twitter/X** | โพสต์ · ไลก์ · รีทวิต · ดูฟีด |
| ⚙️ **ตั้งค่า** | โปรไฟล์ · วอลเปเปอร์ · ยอดเงิน · ประวัติการใช้จ่าย |

### 📝 แท็บอื่นๆ
- **บันทึก** — เพิ่มโน้ตให้ตัวละครจำ ไม่มีวันลืม
- **เพลง** — วางลิ้งก์ YouTube สร้าง Playlist เล่นเพลงได้
- **สภาพอากาศ** — ดูวัน เวลา ฤดูกาล บรรยากาศ
- **เลี้ยงสัตว์** — เลี้ยงสัตว์แก้เบื่อตอนรอ Gen (ไม่กระทบ Roleplay)

### 🤖 AI-Powered
- แชทกับ {{Char}} ใน LINE/Instagram DM จะตอบกลับโดย AI อัตโนมัติ
- ข้อมูลแยกตามตัวละครแต่ละตัว

---

## 🚀 วิธีติดตั้ง

### วิธีที่ 1: ผ่าน SillyTavern UI (แนะนำ)
1. เปิด SillyTavern → คลิก **Extensions** (ไอคอนตัวต่อ)  
2. คลิก **Install extension**  
3. วาง URL:
   ```
   https://github.com/YOUR_USERNAME/sillytavern-phonelife
   ```
4. กด Install แล้ว Refresh หน้า

### วิธีที่ 2: ติดตั้งด้วยตัวเอง
```bash
cd SillyTavern/public/extensions/third-party
git clone https://github.com/YOUR_USERNAME/sillytavern-phonelife
```
แล้ว Refresh SillyTavern

---

## 🎮 วิธีใช้

1. เลือกตัวละครที่อยากเล่นใน SillyTavern ตามปกติ
2. มองหา **ไอคอนวงกลมหมีสีชมพู** ที่มุมขวาล่าง 🐻
3. คลิกเพื่อเปิดโทรศัพท์
4. เลือกแถบ: **หน้าหลัก · บันทึก · เพลง · สภาพอากาศ · เลี้ยงสัตว์**
5. กดแอพในหน้าหลักเพื่อเข้า Instagram, LINE ฯลฯ

---

## 📁 โครงสร้างไฟล์
```
sillytavern-phonelife/
├── manifest.json    ← ข้อมูล Extension
├── index.js         ← Logic หลัก
├── style.css        ← UI สไตล์ Pastel Kawaii
└── README.md
```

---

## 🎨 ธีม
ใช้ธีม **Soft Pastel Kawaii** — สีชมพู · ม่วงอ่อน · ขาว · glassmorphism  
รองรับ Dark Mode ผ่านตั้งค่าในแอพ

---

## 📝 License
MIT License — ใช้ได้ฟรี แก้ไขได้ตามต้องการ
