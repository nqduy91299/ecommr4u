import { type NextRequest, NextResponse } from 'next/server';

/** Chuyển hướng sớm khi chưa có phiên. Việc kiểm tra thật nằm ở requireAdmin(). */
export function proxy(req: NextRequest) {
  const login = req.nextUrl.pathname === '/quan-ly/dang-nhap';
  if (!login && !req.cookies.has('mc_phien'))
    return NextResponse.redirect(new URL('/quan-ly/dang-nhap', req.url));
  return NextResponse.next();
}
export const config = { matcher: '/quan-ly/:path*' };
