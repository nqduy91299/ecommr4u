import Link from 'next/link';
import type { ShopSettings } from '@/lib/domain';

export function Footer({ s }: { s: ShopSettings }) {
  const contact = [
    s.phone && { label: `Gọi ${s.phone}`, href: `tel:${s.phone}` },
    s.zalo && { label: 'Nhắn Zalo', href: `https://zalo.me/${s.zalo.replace(/\D/g, '')}` },
    s.facebook && { label: 'Facebook', href: s.facebook },
  ].filter((x) => !!x);
  return (
    <footer className="bg-ink mt-auto text-white [--focus:var(--color-chanh)]">
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1fr_auto_auto] md:gap-20 md:py-20">
        <div>
          <p className="display text-5xl md:text-7xl" translate="no">
            {s.name}
          </p>
          <p className="mt-4 max-w-sm text-white/80">
            {s.tagline}. Mỗi món móc từng mũi một nên hai món cùng mẫu cũng không giống hệt nhau.
          </p>
        </div>
        <nav aria-label="Chân trang" className="flex flex-col items-start gap-1 text-lg">
          {(
            [
              ['/cua-hang', 'Cửa hàng'],
              ['/phoi-mau', 'Phối màu 3D'],
              ['/khach-ke', 'Khách kể'],
              ['/don-hang', 'Tra đơn hàng'],
            ] as const
          ).map(([href, label]) => (
            <Link key={href} href={href} className="py-1.5 hover:underline">
              {label}
            </Link>
          ))}
        </nav>
        {contact.length || s.address ? (
          <address className="flex flex-col items-start gap-1 text-lg not-italic">
            {contact.map((c) => (
              <a key={c.href} href={c.href} className="py-1.5 hover:underline">
                {c.label}
              </a>
            ))}
            {s.address ? <span className="max-w-60 py-1.5 text-white/80">{s.address}</span> : null}
          </address>
        ) : null}
      </div>
    </footer>
  );
}
