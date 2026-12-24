'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';

const LINKS = [
  ['/cua-hang', 'Cửa hàng'],
  ['/phoi-mau', 'Phối màu 3D'],
  ['/khach-ke', 'Khách kể'],
  ['/don-hang', 'Tra đơn'],
] as const;
interface Props {
  className: string;
  onNavigate?: () => void;
}

/** Đánh dấu trang hiện tại cần đường dẫn lúc chạy, nên bọc Suspense để vỏ trang vẫn tĩnh. */
export function NavLinks(p: Props) {
  return (
    <Suspense fallback={<List {...p} path="" />}>
      <Current {...p} />
    </Suspense>
  );
}
function Current(p: Props) {
  return <List {...p} path={usePathname()} />;
}
function List({ className, onNavigate, path }: Props & { path: string }) {
  return LINKS.map(([href, label]) => (
    <Link
      key={href}
      href={href}
      onClick={onNavigate}
      aria-current={path.startsWith(href) ? 'page' : undefined}
      className={className}
    >
      {label}
    </Link>
  ));
}
