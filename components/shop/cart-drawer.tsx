'use client';
import { Minus, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { type CartLine, setQty, useCart } from '@/lib/cart';
import { money } from '@/lib/domain';
import { Swatches } from './swatches';
import { ProductImage } from './product-image';

export function CartDrawer({ freeShipFrom }: { freeShipFrom: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const lines = useCart();
  const subtotal = lines.reduce((s, l) => s + l.view.price * l.qty, 0);
  const left = freeShipFrom - subtotal;
  const close = () => ref.current?.close();

  useEffect(() => {
    const open = () => {
      if (!ref.current?.open) ref.current?.showModal();
    };
    addEventListener('mo-gio-hang', open);
    return () => removeEventListener('mo-gio-hang', open);
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="gio-tieu-de"
      className="drawer bg-paper text-ink"
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 id="gio-tieu-de" className="display text-3xl">
            Giỏ của bạn
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Đóng giỏ hàng"
            className="hover:bg-wash grid size-11 place-items-center rounded-full"
          >
            <X aria-hidden size={24} strokeWidth={2.2} />
          </button>
        </div>
        {lines.length ? (
          <>
            <ul className="flex-1 overflow-y-auto overscroll-contain px-5">
              {lines.map((l) => (
                <li key={l.key} className="border-line border-b py-4 last:border-0">
                  <CartRow l={l} onNavigate={close} />
                </li>
              ))}
            </ul>
            <div className="border-line border-t px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {freeShipFrom > 0 ? (
                <p className="text-soft mb-3 text-[0.95rem]">
                  {left > 0
                    ? `Mua thêm ${money(left)} nữa là shop miễn phí giao.`
                    : 'Đơn này được miễn phí giao.'}
                </p>
              ) : null}
              <p className="mb-4 flex items-baseline justify-between text-lg">
                Tạm tính <strong className="num text-2xl">{money(subtotal)}</strong>
              </p>
              <Link href="/thanh-toan" onClick={close} className="btn w-full">
                Đặt hàng
              </Link>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-start gap-4 px-5 pt-4">
            <p className="text-soft text-lg">
              Giỏ đang trống. Xem tiệm có gì, hoặc tự phối một bạn theo màu bạn thích.
            </p>
            <Link href="/cua-hang" onClick={close} className="btn">
              Xem cửa hàng
            </Link>
            <Link href="/phoi-mau" onClick={close} className="btn btn-line">
              Phối màu 3D
            </Link>
          </div>
        )}
      </div>
    </dialog>
  );
}

export function CartRow({
  l,
  problem,
  onNavigate,
}: {
  l: CartLine;
  problem?: string | null;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex gap-4">
      <div className="size-20 shrink-0 overflow-hidden" style={{ background: l.view.ground }}>
        <ProductImage src={l.view.image} alt="" sizes="80px" className="size-full" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <Link
            href={`/cua-hang/${l.view.slug}`}
            onClick={onNavigate}
            className="font-bold hover:underline"
          >
            {l.view.name}
          </Link>
          <span className="num shrink-0 font-semibold">{money(l.view.price * l.qty)}</span>
        </div>
        <p className="text-soft mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.95rem]">
          {l.view.variantName}
          {l.custom ? <Swatches colors={l.custom.colors} /> : null}
          {l.custom?.tag ? <span>thêu “{l.custom.tag}”</span> : null}
        </p>
        <div className="mt-2 flex items-center gap-1">
          <Step
            label={l.qty === 1 ? `Bỏ ${l.view.name} khỏi giỏ` : `Bớt một ${l.view.name}`}
            onClick={() => setQty(l.key, l.qty - 1)}
          >
            {l.qty === 1 ? (
              <X aria-hidden size={18} strokeWidth={2.4} />
            ) : (
              <Minus aria-hidden size={18} strokeWidth={2.4} />
            )}
          </Step>
          <span className="num w-8 text-center font-semibold" aria-label={`Số lượng ${l.qty}`}>
            {l.qty}
          </span>
          <Step
            label={`Thêm một ${l.view.name}`}
            onClick={() => setQty(l.key, Math.min(20, l.qty + 1))}
          >
            <Plus aria-hidden size={18} strokeWidth={2.4} />
          </Step>
        </div>
        {problem ? (
          <p role="alert" className="text-do mt-1 font-semibold">
            {problem}
          </p>
        ) : null}
      </div>
    </div>
  );
}
function Step({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="bg-wash hover:bg-line grid size-11 place-items-center rounded-full transition-transform duration-150 active:scale-95"
    >
      {children}
    </button>
  );
}
