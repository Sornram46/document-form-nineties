import Image from 'next/image';
import { hasAdminSession } from '../../lib/admin-session.mjs';
import { getEmployeeStorage, readEmployeeDirectory } from '../../lib/employee-store.mjs';
import { logOut } from './actions';
import { AdminLoginForm, EmployeeStatusControl } from './admin-controls';
import styles from './admin.module.css';

export const metadata = {
  title: 'จัดการพนักงาน | Nineties',
  robots: { index: false, follow: false },
};

const storageNames = { supabase: 'Supabase', 'sqlite-test': 'SQLite ฐานทดสอบ', sqlite: 'SQLite ในเครื่อง' };
const statusNames = { all: 'ทุกสถานะ', active: 'Active', inactive: 'Inactive' };
const numberFormatter = new Intl.NumberFormat('th-TH');

export default async function AdminPage({ searchParams }) {
  const signedIn = await hasAdminSession();

  return (
    <>
      <a className="skip-link" href="#admin-main">ข้ามไปยังเนื้อหา</a>
      <header className={styles.header}>
        <div className={`${styles.shell} ${styles.headerInner}`}>
          <div className={styles.brand}>
            <Image className="brand-logo" src="/favicon.jpg" alt="" width={40} height={40} loading="eager" unoptimized />
            <span className="brand-name" lang="en">Nineties</span>
            <span className="brand-division">แอดมิน</span>
          </div>
          <div className={styles.headerActions}>
            <a className={styles.navLink} href="/">แบบฟอร์มพนักงาน</a>
            {signedIn && <form action={logOut}><button type="submit" className={styles.outlineButton}>ออกจากระบบ</button></form>}
          </div>
        </div>
      </header>

      <main id="admin-main" className={`${styles.shell} ${styles.main}`} tabIndex={-1}>
        {signedIn ? (
          <EmployeeDashboard params={await searchParams} />
        ) : (
          <section className={`${styles.panel} ${styles.loginPanel}`} aria-labelledby="admin-login-title">
            <h1 id="admin-login-title">เข้าสู่ระบบแอดมิน</h1>
            <AdminLoginForm />
          </section>
        )}
      </main>
    </>
  );
}

async function EmployeeDashboard({ params }) {
  const search = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const status = typeof params.status === 'string' && Object.hasOwn(statusNames, params.status) ? params.status : 'all';
  const requestedPage = typeof params.page === 'string' && /^\d{1,5}$/.test(params.page) ? Number(params.page) : 1;
  const page = Math.max(1, requestedPage);
  const storage = storageNames[getEmployeeStorage()];

  let directory;
  try {
    directory = await readEmployeeDirectory({ search, status, page });
  } catch (error) {
    console.error('Employee directory load failed:', error.code ?? error.name);
  }

  return (
    <>
      <div className={styles.pageHeading}>
        <h1>จัดการพนักงาน</h1>
        <p>ข้อมูลจาก <strong>{storage}</strong></p>
      </div>
      {directory ? (
        <>
          <dl className={styles.metrics}>
            <div className={styles.metric}><dt>พนักงานทั้งหมด</dt><dd>{numberFormatter.format(directory.total)}</dd></div>
            <div className={`${styles.metric} ${styles.activeMetric}`}><dt>Active</dt><dd>{numberFormatter.format(directory.active)}</dd></div>
            <div className={styles.metric}><dt>Inactive</dt><dd>{numberFormatter.format(directory.total - directory.active)}</dd></div>
          </dl>

          <section className={styles.panel} aria-labelledby="employee-list-title">
            <div className={styles.directoryHeader}>
              <h2 id="employee-list-title">รายชื่อพนักงาน</h2>
              <form action="/admin" method="get" className={styles.filters}>
                <div className={`${styles.control} ${styles.searchControl}`}>
                  <label htmlFor="employee-search">ค้นหาพนักงาน</label>
                  <input id="employee-search" name="q" type="search" maxLength={100} defaultValue={search}
                    placeholder="ชื่อ เบอร์โทร หรือสาขา" />
                </div>
                <div className={styles.control}>
                  <label htmlFor="employee-status">สถานะ</label>
                  <select id="employee-status" name="status" defaultValue={status}>
                    {Object.entries(statusNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <button type="submit" className="primary-button">ค้นหา</button>
              </form>
            </div>

            {directory.employees.length ? (
              <>
                <div className={styles.directoryColumns} aria-hidden="true">
                  <span>พนักงาน</span><span>สาขาและพื้นที่</span><span>เบอร์โทร</span><span>สถานะ</span><span>จัดการ</span>
                </div>
                <ul className={styles.employeeList}>
                  {directory.employees.map((employee) => <EmployeeRow key={employee.id} employee={employee} />)}
                </ul>
              </>
            ) : (
              <p className={styles.empty}>{search || status !== 'all' ? 'ไม่พบพนักงานตามเงื่อนไขที่เลือก' : 'ยังไม่มีรายการในหน้านี้'}</p>
            )}

            {(page > 1 || directory.hasNext) && (
              <nav aria-label="หน้ารายชื่อพนักงาน" className={styles.pagination}>
                {page > 1 && <a className={styles.outlineButton} href={directoryUrl(search, status, page - 1)}>ก่อนหน้า</a>}
                <span>หน้า {numberFormatter.format(page)}</span>
                {directory.hasNext && <a className={styles.outlineButton} href={directoryUrl(search, status, page + 1)}>ถัดไป</a>}
              </nav>
            )}
          </section>
        </>
      ) : <p className="form-message" role="alert">โหลดข้อมูลพนักงานไม่ได้ กรุณาลองอีกครั้ง</p>}
    </>
  );
}

function directoryUrl(search, status, page) {
  const query = new URLSearchParams({ page: String(page) });
  if (search) query.set('q', search);
  if (status !== 'all') query.set('status', status);
  return `/admin?${query}`;
}

function EmployeeRow({ employee }) {
  return (
    <li className={styles.employeeRow}>
      <div className={styles.employeeIdentity}>
        <strong>{employee.full_name}</strong>
        <span className={styles.secondary}>ลำดับ {employee.id}{employee.nickname && ` · ${employee.nickname}`}</span>
        <details className={styles.details}>
          <summary>รายละเอียด</summary>
          <dl>
            <dt>Area</dt><dd>{employee.area_contact || '—'}</dd>
            <dt>เบอร์โทร Area</dt><dd>{employee.area_phone || '—'}</dd>
            <dt>ที่อยู่หน้าร้าน</dt><dd>{employee.storefront_address || '—'}</dd>
          </dl>
        </details>
      </div>
      <div className={styles.employeeBranch}>
        <span className={styles.mobileLabel}>สาขา</span>{employee.branch}
        {employee.area && <span className={styles.secondary}>{employee.area}</span>}
      </div>
      <div className={styles.employeePhone}>
        <span className={styles.mobileLabel}>เบอร์โทร</span>{employee.phone || '—'}
      </div>
      <div><span className={`${styles.status} ${employee.active ? styles.active : styles.inactive}`}>
        {employee.active ? 'Active' : 'Inactive'}
      </span></div>
      <EmployeeStatusControl id={employee.id} active={employee.active} name={employee.full_name} />
    </li>
  );
}
