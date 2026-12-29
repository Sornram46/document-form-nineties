import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';

const sessionSeconds = 4 * 60 * 60;
const issuer = 'nineties-onboarding';
const loopback = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;
let failedAttempts = 0;
let resetAt = 0;

async function sessionContext() {
  const host = (await headers()).get('host')?.toLowerCase();
  if (!host) return null;

  return {
    audience: `admin@${host}`,
    name: `nineties_admin_${host.match(/:(\d+)$/)?.[1] || 'default'}`,
    options: { httpOnly: true, secure: !loopback.test(host), sameSite: 'strict', path: '/admin' },
  };
}

function sessionKey() {
  const secret = process.env.ONBOARDING_ADMIN_SESSION_SECRET;
  return secret?.length >= 32 ? new TextEncoder().encode(secret) : null;
}

function digest(value) {
  return createHash('sha256').update(value).digest();
}

export async function hasAdminSession() {
  const context = await sessionContext();
  const key = sessionKey();
  if (!context || !key) return false;
  const token = (await cookies()).get(context.name)?.value;
  if (!token) return false;

  try {
    await jwtVerify(token, key, {
      algorithms: ['HS256'],
      issuer,
      audience: context.audience,
      subject: 'admin',
      requiredClaims: ['iat', 'exp'],
    });
    return true;
  } catch {
    return false;
  }
}

export async function signInAdmin(password) {
  const configuredPassword = process.env.ONBOARDING_ADMIN_PASSWORD;
  const key = sessionKey();
  if (!configuredPassword || !key) return 'กรุณาตั้งค่ารหัสผ่านและเซสชันแอดมินก่อนเข้าสู่ระบบ';
  if (configuredPassword.length < 16) return 'รหัสผ่านแอดมินที่ตั้งไว้ต้องมีอย่างน้อย 16 ตัวอักษร';

  if (Date.now() >= resetAt) {
    resetAt = Date.now() + 60_000;
    failedAttempts = 0;
  }
  if (failedAttempts >= 8) return 'ลองเข้าสู่ระบบหลายครั้งแล้ว กรุณารอสักครู่แล้วลองใหม่';

  if (typeof password !== 'string' || password.length > 256
    || !timingSafeEqual(digest(password), digest(configuredPassword))) {
    failedAttempts++;
    return 'รหัสผ่านแอดมินไม่ถูกต้อง';
  }

  const context = await sessionContext();
  if (!context) return 'เข้าสู่ระบบไม่ได้ กรุณาลองอีกครั้ง';

  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(issuer)
    .setSubject('admin')
    .setAudience(context.audience)
    .setIssuedAt()
    .setExpirationTime(`${sessionSeconds}s`)
    .sign(key);

  (await cookies()).set(context.name, token, { ...context.options, maxAge: sessionSeconds });
  failedAttempts = 0;
  return null;
}

export async function signOutAdmin() {
  const context = await sessionContext();
  if (context) (await cookies()).set(context.name, '', { ...context.options, maxAge: 0 });
}
