# แบบฟอร์มพนักงานใหม่ Nineties

ระบบนี้ใช้รับข้อมูลพนักงานใหม่และสาขาที่เข้าประจำ ฐานข้อมูลสร้างลำดับให้หลังบันทึกสำเร็จ ค่าเริ่มต้นบันทึกลง SQLite และสามารถตั้งค่าให้บันทึกลง PostgreSQL ของ Supabase ได้

## ทดลองใช้งาน

หน้าแบบฟอร์มใช้ Next.js App Router ใช้ Node.js 24 ขึ้นไป เปิด PowerShell ในโฟลเดอร์โปรเจกต์แล้วรันคำสั่งต่อไปนี้

```powershell
npm.cmd install
npm.cmd run dev
```

เปิด [แบบฟอร์มพนักงานใหม่](http://127.0.0.1:3000/) กรอกข้อมูลให้ครบทุกช่อง แล้วกด **บันทึกข้อมูล** ช่องที่เว้นว่างหรือกรอกผิดจะแสดงกรอบสีแดงพร้อมข้อความใต้ช่อง และมี toast เตือนเมื่อกดบันทึก หน้ายืนยันจะแสดงลำดับรายการเมื่อบันทึกสำเร็จ

หมวด **สาขาและพื้นที่** เริ่มแบบย่อ กด **ขยาย** เพื่อแสดงช่องกรอก ค่าที่กรอกไว้จะถูกเก็บระหว่างการย่อและขยาย ถ้ากดบันทึกแล้วหมวดนี้มีข้อผิดพลาด ระบบจะเปิดหมวดให้โดยอัตโนมัติ

## ดูข้อมูลที่บันทึก

เปิดไฟล์ `data/employees.sqlite` ด้วยโปรแกรมที่รองรับ SQLite แล้วเรียกใช้คำสั่งนี้เพื่อดูรายการล่าสุดก่อน

```sql
SELECT
  id AS "ลำดับ",
  area AS "พื้นที่",
  area_contact AS "Area",
  area_phone AS "เบอร์โทร Area",
  branch AS "สาขา",
  full_name AS "ชื่อ - นามสกุล",
  nickname AS "ชื่อเล่น",
  phone AS "เบอร์โทร",
  storefront_address AS "ที่อยู่หน้าร้าน"
FROM employees
ORDER BY id DESC;
```

## เชื่อมต่อ Supabase

ใช้ [migration สร้างตารางพนักงาน](supabase/migrations/20261228094059_create_onboarding_employees.sql) เพื่อเตรียม `onboarding.employees` ในโปรเจกต์ Supabase

ตั้งค่าฝั่งเซิร์ฟเวอร์ใน `.env.local` ตามตัวอย่างนี้ โดยใช้ [Session pooler ของโปรเจกต์ Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres#shared-pooler-session-mode) และบัญชีฐานข้อมูลที่ได้รับสิทธิ์เข้าถึงตารางของแบบฟอร์ม

```dotenv
ONBOARDING_DATABASE_URL=postgresql://ROLE.PROJECT_REF:PASSWORD@POOLER_HOST:5432/postgres
ONBOARDING_DB_SCHEMA=onboarding
```

แอปบันทึกลงตาราง `employees` ใน schema ที่ระบุ ตั้งค่า `ONBOARDING_DB_PATH` เมื่อต้องการทดลองกับ SQLite แยกจาก Supabase

การเชื่อมต่อกับ Supabase และ Session pooler ใช้ TLS และตรวจสอบใบรับรองด้วย [Supabase Root CA](https://supabase.com/docs/guides/platform/ssl-enforcement)

## ทดลองกับฐานข้อมูลแยก

```powershell
$env:ONBOARDING_DB_PATH = 'data/employees-test.sqlite'
npm.cmd run dev -- --port 3001
```

เปิด [หน้าทดสอบ](http://127.0.0.1:3001/) แล้วตรวจรายการใน `data/employees-test.sqlite` ข้อความข้างปุ่มบันทึกและหน้าสำเร็จจะแสดงฐานข้อมูลของรายการ หากต้องการรันจากไฟล์ที่ build แล้ว ให้ใช้ `npm.cmd run build` ตามด้วย `npm.cmd start` เซิร์ฟเวอร์รับการเชื่อมต่อจากเครื่องที่รันโปรแกรมเท่านั้น

## จัดการพนักงาน

เปิด [หน้าแอดมิน](http://127.0.0.1:3000/admin) แล้วเข้าสู่ระบบด้วยรหัส `ONBOARDING_ADMIN_PASSWORD` จาก `.env.local` รหัสต้องมีอย่างน้อย 16 ตัวอักษร เซสชันใช้ `ONBOARDING_ADMIN_SESSION_SECRET` จากไฟล์เดียวกัน หน้าจัดการแสดงจำนวนพนักงานแต่ละสถานะ ค้นหาตามชื่อ เบอร์โทร หรือสาขา และเปิดหรือปิดสถานะของแต่ละคนได้

ใช้ [migration เพิ่มสถานะพนักงาน](supabase/migrations/20261228102058_add_employee_active.sql) กับ Supabase พนักงานเดิมและรายการใหม่เริ่มเป็น Active
