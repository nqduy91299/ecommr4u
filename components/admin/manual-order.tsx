'use client';
import { X } from 'lucide-react';
import { startTransition, useActionState, useRef, useState } from 'react';
import { Field } from '@/components/shop/field';
import {
  CHANNELS,
  CHANNEL_LABEL,
  PAYMENT_LABEL,
  PAYMENT_METHODS,
  PROVINCES,
  money,
} from '@/lib/domain';
import { createManualOrder } from '@/lib/server/admin-actions';
import { useFocusError } from '@/lib/use-focus-error';

interface Option {
  productId: string;
  variantId: string;
  label: string;
  price: number;
  stock: number;
}
const digits = (s: string) => Number(s.replace(/\D/g, '')) || 0;

export function ManualOrder({ options }: { options: Option[] }) {
  const [state, action, pending] = useActionState(createManualOrder, null);
  const [lines, setLines] = useState<{ variantId: string; qty: number }[]>([]);
  const [ship, setShip] = useState('0');
  const [discount, setDiscount] = useState('0');
  const requestId = useRef('');
  const by = new Map(options.map((o) => [o.variantId, o]));
  const err = state && !state.ok ? state : null;
  const form = useFocusError(err?.field, state);
  const on = (n: string) => (err?.field === n ? err.error : undefined);
  const subtotal = lines.reduce((s, l) => s + by.get(l.variantId)!.price * l.qty, 0);
  const total = Math.max(0, subtotal - digits(discount)) + digits(ship);

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        requestId.current ||= crypto.randomUUID();
        f.set('requestId', requestId.current);
        startTransition(() => action(f));
      }}
      className="grid gap-10 lg:grid-cols-[1fr_20rem]"
    >
      <input
        type="hidden"
        name="lines"
        value={JSON.stringify(
          lines.map((l) => ({ ...l, productId: by.get(l.variantId)!.productId })),
        )}
      />
      <div className="space-y-8">
        <section aria-labelledby="mon">
          <h2 id="mon" className="mb-3 text-xl font-bold">
            Món
          </h2>
          <ul className="mb-3">
            {lines.map((l) => {
              const o = by.get(l.variantId)!;
              return (
                <li key={l.variantId} className="border-line flex items-center gap-3 border-b py-2">
                  <span className="min-w-0 flex-1">{o.label}</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.min(20, o.stock)}
                    value={l.qty}
                    aria-label={`Số lượng ${o.label}`}
                    onChange={(e) => {
                      const qty = Math.min(20, o.stock, Math.max(1, Number(e.target.value) || 1));
                      setLines((x) =>
                        x.map((y) => (y.variantId === l.variantId ? { ...y, qty } : y)),
                      );
                    }}
                    className="field field-sm num w-20"
                  />
                  <span className="num w-28 text-right">{money(o.price * l.qty)}</span>
                  <button
                    type="button"
                    aria-label={`Bỏ ${o.label}`}
                    onClick={() => setLines((x) => x.filter((y) => y.variantId !== l.variantId))}
                    className="hover:bg-wash grid size-10 place-items-center rounded-full"
                  >
                    <X aria-hidden size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
          <select
            value=""
            aria-label="Thêm món vào đơn"
            onChange={(e) => {
              const variantId = e.target.value;
              if (variantId)
                setLines((x) =>
                  x.some((y) => y.variantId === variantId) ? x : [...x, { variantId, qty: 1 }],
                );
            }}
            className="field"
          >
            <option value="">Thêm món…</option>
            {options.map((o) => (
              <option key={o.variantId} value={o.variantId} disabled={!o.stock}>
                {o.label} ({o.stock ? `còn ${o.stock}` : 'hết hàng'})
              </option>
            ))}
          </select>
        </section>
        <section aria-labelledby="khach" className="grid gap-4 sm:grid-cols-2">
          <h2 id="khach" className="text-xl font-bold sm:col-span-2">
            Khách
          </h2>
          <Field label="Tên" error={on('customerName')} hint="Bỏ trống thì ghi là Khách lẻ">
            {(p) => <input {...p} name="customerName" autoComplete="off" className="field" />}
          </Field>
          <Field label="Số điện thoại" error={on('phone')}>
            {(p) => (
              <input
                {...p}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                className="field num"
              />
            )}
          </Field>
          <Field label="Địa chỉ" error={on('address')}>
            {(p) => <input {...p} name="address" autoComplete="off" className="field" />}
          </Field>
          <Field label="Tỉnh thành" error={on('province')}>
            {(p) => (
              <select {...p} name="province" className="field">
                <option value="">Không giao</option>
                {PROVINCES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
          </Field>
          <div className="sm:col-span-2">
            <Field label="Ghi chú" error={on('note')}>
              {(p) => <input {...p} name="note" autoComplete="off" className="field" />}
            </Field>
          </div>
        </section>
      </div>
      <aside className="bg-wash h-fit space-y-4 rounded-[14px] p-5 lg:sticky lg:top-8">
        <Field label="Khách đến từ">
          {(p) => (
            <select {...p} name="channel" defaultValue="tai_quay" className="field">
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {CHANNEL_LABEL[c]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Cách trả">
          {(p) => (
            <select {...p} name="paymentMethod" defaultValue="tien_mat" className="field">
              {PAYMENT_METHODS.map((c) => (
                <option key={c} value={c}>
                  {PAYMENT_LABEL[c]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phí giao" error={on('shippingFee')}>
            {(p) => (
              <input
                {...p}
                name="shippingFee"
                inputMode="numeric"
                value={ship}
                onChange={(e) => setShip(e.target.value)}
                className="field num"
              />
            )}
          </Field>
          <Field label="Giảm" error={on('discount')}>
            {(p) => (
              <input
                {...p}
                name="discount"
                inputMode="numeric"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="field num"
              />
            )}
          </Field>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
          <input
            type="checkbox"
            name="paid"
            value="1"
            defaultChecked
            className="accent-ink size-5"
          />
          Đã nhận tiền, ghi vào sổ thu
        </label>
        <p className="border-line flex items-baseline justify-between border-t pt-4">
          Tổng <strong className="num text-2xl">{money(total)}</strong>
        </p>
        {err &&
        ![
          'customerName',
          'phone',
          'address',
          'province',
          'note',
          'shippingFee',
          'discount',
        ].includes(err.field ?? '') ? (
          <p role="alert" className="text-do font-semibold">
            {err.error}
          </p>
        ) : null}
        <button type="submit" disabled={pending || !lines.length} className="btn w-full">
          {pending ? 'Đang lưu…' : 'Lưu đơn'}
        </button>
      </aside>
    </form>
  );
}
