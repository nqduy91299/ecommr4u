import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Settings,
  Spool,
  Store,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { logout } from '@/lib/server/admin-actions';

const LINKS = [
  { href: '/quan-ly', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/quan-ly/don', label: 'Đơn hàng', icon: ClipboardList },
  { href: '/quan-ly/thu-chi', label: 'Thu chi', icon: Wallet },
  { href: '/quan-ly/san-pham', label: 'Sản phẩm', icon: Package },
  { href: '/quan-ly/kho', label: 'Kho len', icon: Spool },
  { href: '/quan-ly/danh-gia', label: 'Đánh giá', icon: MessageSquare },
  { href: '/quan-ly/cai-dat', label: 'Cài đặt', icon: Settings },
] as const;

export function AdminNav({ at }: { at: string }) {
  return (
    <aside className="no-print bg-wash lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-4">
      <p className="hidden px-3 pt-2 pb-5 text-lg font-bold lg:block">Quản lý shop</p>
      <Links at={at} />
      <div className="mt-auto hidden flex-col lg:flex">
        <Link
          href="/"
          className="hover:bg-line flex min-h-11 items-center gap-3 rounded-[10px] px-3"
        >
          <Store aria-hidden size={19} /> Xem cửa hàng
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="hover:bg-line flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left"
          >
            <LogOut aria-hidden size={19} /> Đăng xuất
          </button>
        </form>
      </div>
    </aside>
  );
}
/** Máy tính: cột bên trái. Điện thoại: thanh dưới đáy, cuộn ngang. */
function Links({ at }: { at: string }) {
  return (
    <nav
      aria-label="Quản lý"
      className="max-lg:border-line max-lg:bg-paper scrollbar-none max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:flex max-lg:overflow-x-auto max-lg:border-t max-lg:pb-[env(safe-area-inset-bottom)] lg:flex lg:flex-col"
    >
      {LINKS.map(({ href, label, icon: Icon }) => {
        const on = href === (at ? `/quan-ly/${at}` : '/quan-ly');
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? 'page' : undefined}
            className="max-lg:aria-[current]:text-coban lg:hover:bg-line lg:aria-[current]:bg-ink flex shrink-0 items-center gap-3 rounded-[10px] font-medium aria-[current]:font-bold max-lg:min-w-[5.2rem] max-lg:flex-col max-lg:gap-1 max-lg:py-2.5 max-lg:text-[0.8rem] lg:min-h-11 lg:px-3 lg:aria-[current]:text-white"
          >
            <Icon aria-hidden size={19} strokeWidth={on ? 2.4 : 2} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
