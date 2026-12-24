import { Suspense } from 'react';
import { inkOn } from '@/lib/color';
import { getSettings } from '@/lib/server/catalog';
import { CartDrawer } from './cart-drawer';
import { Footer } from './footer';
import { Header } from './header';

/** Vỏ của mọi trang cửa hàng. `ground` là màu nền phần đầu trang. */
export async function Shell({
  children,
  ground = '#ffffff',
  bare = false,
  flush = false,
}: {
  children: React.ReactNode;
  ground?: string;
  /** Bỏ chân trang, dành cho xưởng phối màu toàn màn hình. */
  bare?: boolean;
  /** Nội dung tràn lên sau thanh đầu trang. */
  flush?: boolean;
}) {
  const s = await getSettings();
  return (
    <div
      data-shell=""
      style={
        {
          '--ground': ground,
          '--on': inkOn(ground),
          '--on-inv': inkOn(ground) === '#ffffff' ? '#231a55' : '#ffffff',
          color: 'var(--on)',
        } as React.CSSProperties
      }
      className="flex min-h-dvh flex-col"
    >
      <a
        href="#noi-dung"
        className="btn fixed top-3 left-3 z-50 -translate-y-24 focus:translate-y-0"
      >
        Đi thẳng tới nội dung
      </a>
      <Header name={s.name} />
      <main id="noi-dung" className={`flex flex-1 flex-col ${flush ? '' : 'pt-16 md:pt-20'}`}>
        {children}
      </main>
      {bare ? null : <Footer s={s} />}
      <Suspense>
        <CartDrawer freeShipFrom={s.freeShipFrom} />
      </Suspense>
    </div>
  );
}
