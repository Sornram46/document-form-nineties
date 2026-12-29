'use client';

import { useActionState, useState } from 'react';
import { logIn, updateEmployeeStatus } from './actions';
import styles from './admin.module.css';

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(logIn, null, '/admin');
  const [passwordVisible, setPasswordVisible] = useState(false);

  return (
    <form action={action} className={styles.loginForm} onSubmit={() => setPasswordVisible(false)}>
      <div className={styles.control}>
        <label htmlFor="admin-password">รหัสผ่านแอดมิน</label>
        <div className={styles.passwordField}>
          <input
            id="admin-password"
            name="password"
            type={passwordVisible ? 'text' : 'password'}
            autoComplete="current-password"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={256}
            required
          />
          <button
            type="button"
            className={styles.passwordToggle}
            aria-label={passwordVisible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            aria-controls="admin-password"
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {passwordVisible && <path d="m3 3 18 18" />}
            </svg>
          </button>
        </div>
      </div>
      {state?.error && <p className={styles.error} role="alert">{state.error}</p>}
      <button className="primary-button" type="submit" disabled={pending}>
        {pending ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
      </button>
    </form>
  );
}

export function EmployeeStatusControl({ id, active, name }) {
  const [state, action, pending] = useActionState(updateEmployeeStatus, null);
  const label = active ? 'ปิดใช้งาน' : 'เปิดใช้งาน';

  return (
    <form action={action} className={styles.statusForm}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={active ? 'inactive' : 'active'} />
      <button className={active ? styles.outlineButton : styles.activateButton} type="submit" disabled={pending}
        aria-label={pending ? 'กำลังบันทึกสถานะ' : `${label} ${name}`}>
        {pending ? 'กำลังบันทึก…' : label}
      </button>
      {state?.error && <p className={styles.error} role="alert">{state.error}</p>}
      {state?.message && <span className="visually-hidden" role="status">{state.message}</span>}
    </form>
  );
}
