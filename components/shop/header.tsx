'use client';
import { Menu, ShoppingBag, X } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { useCartCount } from '@/lib/cart';
import { NavLinks } from './nav-links';

export function Header({ name }: { name: string }) {
  const n = useCartCount();
  const menu = useRef<HTMLDivElement>(null);
  return (
    // Nền 99,6% chứ không đặc hẳn: Chrome cắt nhầm đáy canvas WebGL nằm sau một lớp đặc cố định.
    <header className="fixed inset-x-0 top-0 z-30 bg-[color-mix(in_srgb,var(--ground)_99.6%,transparent)]">
      <div className="wrap flex h-16 items-center gap-2 md:h-20 md:gap-6">
        <Link href="/" className="display mr-auto text-[1.6rem] md:text-[1.9rem]" translate="no">
          {name}
        </Link>
        <nav aria-label="Chính" className="hidden items-center gap-1 md:flex">
          <NavLinks className="rounded-full px-4 py-2 font-semibold decoration-2 hover:underline aria-[current]:underline" />
        </nav>
        <button
          type="button"
          onClick={() => dispatchEvent(new Event('mo-gio-hang'))}
          className="btn btn-sm min-h-11 bg-(--on) text-(--on-inv) hover:bg-(--on)! hover:opacity-85"
        >
          <ShoppingBag aria-hidden size={19} strokeWidth={2.2} />
          Giỏ
          <span aria-live="polite" className="num">
            {n > 0 ? n : <span className="sr-only">đang trống</span>}
          </span>
        </button>
        <button
          type="button"
          popoverTarget="menu"
          aria-label="Mở menu"
          className="grid size-11 place-items-center rounded-full md:hidden"
        >
          <Menu aria-hidden size={26} strokeWidth={2.2} />
        </button>
      </div>
      <div
        ref={menu}
        id="menu"
        popover="auto"
        className="bg-ink fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overscroll-contain p-5 text-white md:hidden"
      >
        <div className="flex h-11 items-center justify-between">
          <span className="display text-2xl" translate="no">
            {name}
          </span>
          <button
            type="button"
            popoverTarget="menu"
            popoverTargetAction="hide"
            aria-label="Đóng menu"
            className="grid size-11 place-items-center"
          >
            <X aria-hidden size={28} strokeWidth={2.2} />
          </button>
        </div>
        <nav aria-label="Menu điện thoại" className="mt-10 flex flex-col gap-2">
          <NavLinks
            onNavigate={() => menu.current?.hidePopover()}
            className="display aria-[current]:text-chanh py-2 text-[2.6rem]"
          />
        </nav>
      </div>
    </header>
  );
}
