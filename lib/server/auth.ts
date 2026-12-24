import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

export const SESSION_COOKIE = 'mc_phien';
const WEEK = 7 * 864e5;

const secret = () => {
  const s = process.env.SESSION_SECRET;
  return s && s.length >= 32 ? s : null;
};
export const adminReady = () => !!secret() && (process.env.ADMIN_PASSWORD?.length ?? 0) >= 8;

const same = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
// Gắn mật khẩu vào chữ ký: đổi mật khẩu là mọi phiên cũ hết hiệu lực.
const sign = (body: string) =>
  createHmac('sha256', `${secret()}:${process.env.ADMIN_PASSWORD}`)
    .update(body)
    .digest('base64url');

export const passwordOk = (input: string) =>
  adminReady() && same(input, process.env.ADMIN_PASSWORD!);

export async function openSession() {
  const until = Date.now() + WEEK;
  (await cookies()).set(SESSION_COOKIE, `${until}.${sign(String(until))}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && !(await isLocal()),
    path: '/',
    expires: until,
  });
}
export async function closeSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
async function isLocal() {
  const host = (await headers()).get('host') ?? '';
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}

export const isAdmin = cache(async () => {
  if (!adminReady()) return false;
  const [until, sig] = ((await cookies()).get(SESSION_COOKIE)?.value ?? '').split('.');
  return !!until && !!sig && same(sig, sign(until)) && Number(until) > Date.now();
});
/** Gọi ở đầu MỌI trang và mọi hành động quản lý. Proxy chỉ chuyển hướng cho nhanh, không phải khoá. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/quan-ly/dang-nhap');
}

export async function clientIp() {
  const h = await headers();
  return h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
}
