'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { hasAdminSession, signInAdmin, signOutAdmin } from '../../lib/admin-session.mjs';
import { setEmployeeActive } from '../../lib/employee-store.mjs';

export async function logIn(_previous, formData) {
  const error = await signInAdmin(formData.get('password'));
  if (error) return { error };
  redirect('/admin');
}

export async function logOut() {
  await signOutAdmin();
  redirect('/admin');
}

export async function updateEmployeeStatus(_previous, formData) {
  if (!(await hasAdminSession())) return { error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง' };

  const employeeId = formData.get('id');
  const status = formData.get('status');
  const id = Number(employeeId);
  if (typeof employeeId !== 'string' || !/^[1-9]\d*$/.test(employeeId)
    || !Number.isSafeInteger(id) || !['active', 'inactive'].includes(status)) {
    return { error: 'ข้อมูลการเปลี่ยนสถานะไม่ถูกต้อง' };
  }

  try {
    const updated = await setEmployeeActive(id, status === 'active');
    if (!updated) return { error: 'ไม่พบรายการพนักงาน' };
  } catch (error) {
    console.error('Employee status update failed:', error.code ?? error.name);
    return { error: 'เปลี่ยนสถานะไม่ได้ กรุณาลองอีกครั้ง' };
  }

  revalidatePath('/admin');
  return { message: status === 'active' ? 'เปิดใช้งานแล้ว' : 'ปิดใช้งานแล้ว' };
}
