# MCBE Launcher

เว็บแอปแบบ mobile-first สำหรับจัดการโปรไฟล์และไฟล์ Add-on ของ Minecraft Bedrock บนเบราว์เซอร์หรือ Android ผ่าน Capacitor ตัวแอปช่วยจัดระเบียบแพ็กและส่งไฟล์ให้แอปที่รองรับ ไม่ได้ดาวน์โหลดตัวเกม ไม่ได้แก้ไขไฟล์เกม และไม่รับรองความเข้ากันได้ของ Add-on กับทุกเวอร์ชัน

## เริ่มใช้งาน

เปิด `www/index.html` ผ่านเว็บเซิร์ฟเวอร์แบบ static หรือเปิดแอป Android ที่สร้างจากโปรเจกต์นี้ ข้อมูลโปรไฟล์และรายการแพ็กจะอยู่ใน LocalStorage ส่วนไฟล์แพ็กจริงจะอยู่ใน IndexedDB ของเบราว์เซอร์/แอป ข้อมูลนี้ไม่ถูกอัปโหลดไปที่เซิร์ฟเวอร์

### โปรไฟล์

1. เปิดเมนู **โปรไฟล์** แล้วกด **สร้างโปรไฟล์**
2. ตั้งชื่อ เช่น `ทดลอง Add-on` หรือ `Survival ปกติ` และใส่เวอร์ชัน/แท็กตามต้องการ
3. เลือกโปรไฟล์ที่ต้องการใช้งาน จากนั้นเพิ่มหรือนำ Add-on ออกจากโปรไฟล์นั้นได้ในหน้าคลัง Add-on
4. กดไอคอนส่งออกเพื่อดาวน์โหลด `mcbe-launcher-settings.json` หรือใช้ **นำเข้า JSON** เพื่อคืนค่าการตั้งค่า

ไฟล์ JSON เก็บโปรไฟล์และข้อมูลรายการแพ็กเท่านั้น **ไม่ได้รวมไฟล์ `.mcpack`/`.mcaddon`** หลังนำเข้าบนอุปกรณ์ใหม่ ให้เพิ่มไฟล์แพ็กอีกครั้ง

### เพิ่มและส่ง Add-on เข้าเกม

- กด **เพิ่ม Add-on** หรือวางไฟล์ในกรอบอัปโหลด เพื่อเลือก `.mcpack` หรือ `.mcaddon`
- กด **เพิ่มจาก URL** เพื่อดาวน์โหลดไฟล์จากลิงก์ตรง URL ต้องลงท้ายด้วยนามสกุลที่รองรับ และเว็บเซิร์ฟเวอร์ต้องอนุญาต CORS การใส่ URL ไม่สามารถข้ามข้อจำกัด CORS ของเบราว์เซอร์ได้
- Launcher อ่านสารบัญ ZIP เพื่อตรวจ `manifest.json` เบื้องต้น แพ็ก `.mcpack` ควรมี manifest อยู่ที่ระดับบนสุด หากพบ manifest ซ้อนในโฟลเดอร์ย่อยหรือไม่พบ manifest จะแสดงคำเตือน สำหรับ `.mcaddon` ที่บรรจุไฟล์ `.mcpack` ซ้อนอยู่ จะแจ้งว่าไม่ได้ตรวจ manifest ภายในแพ็กย่อย การตรวจนี้ไม่ใช่การตรวจความถูกต้องของเนื้อหาแพ็กหรือการรับประกันว่าเกมจะนำเข้าได้
- กด **ส่งไป Minecraft** เพื่อแชร์ไฟล์ผ่านระบบของอุปกรณ์ หาก Minecraft ไม่ปรากฏในรายการแชร์ ให้ดาวน์โหลดแพ็กแล้วเปิดไฟล์จาก Downloads/ตัวจัดการไฟล์โดยเลือก Minecraft
- ปุ่ม **เปิด Minecraft** เรียก URI `minecraft://` บนอุปกรณ์ Android ที่รองรับ URI นี้ใช้เปิดเกมเท่านั้น ไม่ได้แนบไฟล์ Add-on ให้เกม

เว็บเบราว์เซอร์อาจไม่รองรับการแชร์ไฟล์ หรืออาจเปิด URI ไม่ได้ ในกรณีนั้นใช้การดาวน์โหลดและเปิดไฟล์ผ่านตัวจัดการไฟล์แทน พื้นที่ IndexedDB อาจถูกล้างได้เมื่อถอนการติดตั้งแอป ล้างข้อมูลแอป หรือเคลียร์ข้อมูลเว็บไซต์

## Build Android APK ผ่าน GitHub Actions

Workflow อยู่ที่ `.github/workflows/main.yml` และทำงานเมื่อ push หรือเปิด pull request ไปยัง `main`/`master` รวมถึงสั่งทำงานเองได้:

1. Push การเปลี่ยนแปลงไปยัง GitHub
2. เปิดแท็บ **Actions** ของ repository แล้วเลือก **Build Android APK** หากต้องการเริ่มเองให้กด **Run workflow**
3. เมื่อ workflow สำเร็จ เปิด run นั้นและดาวน์โหลด artifact ชื่อ `mcbe-launcher-debug-apk`
4. ไฟล์ที่ได้คือ Debug APK สำหรับติดตั้ง/ทดสอบ ไม่ใช่ APK ที่ลงนามสำหรับเผยแพร่ใน Play Store

workflow ใช้ Node.js 20 และ Java 17 ติดตั้ง dependency จาก `package-lock.json` สร้าง Android platform ด้วย Capacitor แล้วรัน `assembleDebug` โดยสร้างโฟลเดอร์ `android/` ชั่วคราวใน runner

### Build ในเครื่อง

ต้องติดตั้ง Node.js 20 และ Java 17 ก่อน:

```sh
npm ci
npm run check
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

ผลลัพธ์อยู่ที่ `android/app/build/outputs/apk/debug/app-debug.apk` โฟลเดอร์ `android/` ถูกละเว้นจาก Git เพราะ workflow สร้างโครงการ Android จาก Capacitor configuration ทุกครั้ง

## โครงสร้างไฟล์

| Path | หน้าที่ |
| --- | --- |
| `www/index.html` | หน้าหลักและโครง UI, หน้าภาพรวม/โปรไฟล์/Add-on/วิธีใช้ และฟอร์ม |
| `www/style.css` | ธีม responsive สำหรับมือถือและเดสก์ท็อป |
| `www/app.js` | การจัดการโปรไฟล์, LocalStorage, IndexedDB, ตรวจ ZIP/manifest, ดาวน์โหลด/แชร์แพ็ก และนำเข้า/ส่งออก JSON |
| `package.json` | metadata, สคริปต์ตรวจ JavaScript และ dependency ของ Capacitor |
| `package-lock.json` | เวอร์ชัน dependency ที่ล็อกไว้สำหรับ `npm ci` |
| `capacitor.config.json` | ชื่อแอป, Android application ID และ web directory สำหรับ Capacitor |
| `.github/workflows/main.yml` | GitHub Actions สำหรับสร้างและอัปโหลด Debug APK ด้วย Capacitor |
| `.gitignore` | ไม่ติดตาม dependency, Android project ที่สร้างชั่วคราว และไฟล์ระบบ |
| `README.md` | วิธีใช้งาน, build และคำอธิบายไฟล์ |
| `.github/workflow/build -apk.yml` | Workflow เดิมที่วางในโฟลเดอร์ผิดตำแหน่งและสร้างแอปคนละชุด ถูกนำออกเมื่อปรับ workflow ที่ใช้งานจริงใน `.github/workflows/main.yml` |
