import Image from 'next/image';
import { connection } from 'next/server';
import EmployeeForm from './employee-form';
import { getEmployeeStorage } from '../lib/employee-store.mjs';

export default async function Home() {
  await connection();

  return (
    <>
      <a className="skip-link" href="#main-content">ข้ามไปยังเนื้อหา</a>
      <header className="site-header">
        <div className="container brand">
          <Image className="brand-logo" src="/favicon.jpg" alt="" width={40} height={40} loading="eager" unoptimized />
          <span className="brand-name" lang="en">Nineties</span>
          <span className="brand-division">งานบุคคล</span>
        </div>
      </header>

      <main id="main-content" className="container main-content" tabIndex={-1}>
        <div className="intro">
          <h1>แบบฟอร์มพนักงานใหม่</h1>
          <p>กรอกข้อมูลพนักงานและสาขาที่เข้าประจำ</p>
        </div>

        <noscript>
          <p className="form-message">กรุณาเปิด JavaScript ในเบราว์เซอร์เพื่อบันทึกแบบฟอร์ม</p>
        </noscript>
        <EmployeeForm storage={getEmployeeStorage()} />
      </main>
    </>
  );
}
