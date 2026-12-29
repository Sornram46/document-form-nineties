'use client';

import { useActionState } from 'react';
import { logIn, updateEmployeeStatus } from './actions';
import styles from './admin.module.css';

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(logIn, null, '/admin');

  return (
    <form action={action} className={styles.loginForm}>
      <div className={styles.control}>
        <label htmlFor="admin-password">รหัสผ่านแอดมิน</label>
        <input id="admin-password" name="password" type="password" autoComplete="current-password"
          maxLength={256} required />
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
