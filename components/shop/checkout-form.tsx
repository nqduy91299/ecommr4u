'use client';
import Link from 'next/link';
import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { useCart } from '@/lib/cart';
import { PROVINCES, money } from '@/lib/domain';
import { type Quote, placeOrder, quoteCart } from '@/lib/server/shop-actions';
import { useFormErrors } from '@/lib/use-focus-error';
import { CartRow } from './cart-drawer';
import { Field } from './field';

export function CheckoutForm({ bank, home }: { bank: boolean; home: string }) {
  const cart = useCart();
  const [state, action, pending] = useActionState(placeOrder, null);
  const [province, setProvince] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [checking, startCheck] = useTransition();
  const requestId = useRef('');
  const lines = JSON.stringify(
    cart.map(({ productId, variantId, custom, qty }) => ({ productId, variantId, custom, qty })),
  );
  const { form, on, rest, onInput } = useFormErrors(state, ['cart']);

  // Hỏi lại giá, tồn kho và phí giao mỗi khi giỏ hoặc tỉnh thành đổi.
  useEffect(() => {
    let old = false;
    startCheck(async () => {
      const r = await quoteCart(JSON.parse(lines), province);
      if (old) return;
      if (r.ok) setQuote(r.data);
      setQuoteError(r.ok ? '' : r.error);
    });
    return () => {
      old = true;
    };
  }, [lines, province]);

  if (!cart.length)
    return (
      <div className="wrap max-w-2xl py-16">
        <h2 className="display text-3xl">Giỏ đang trống</h2>
        <p className="text-soft mt-3 text-lg">Bạn chọn một món rồi quay lại đây đặt hàng nhé.</p>
        <Link href="/cua-hang" className="btn mt-6">
          Xem cửa hàng
        </Link>
      </div>
    );

  const fresh = quote?.lines.length === cart.length ? quote : null;
  const blocked = fresh?.lines.some((l) => l.problem) ?? false;
  const total = fresh ? fresh.subtotal + (fresh.shipping ?? 0) : null;

  return (
    <form
      ref={form}
      onInput={onInput}
      // Tự gửi thay vì dùng action: React xoá trắng form sau mỗi action, khách sẽ mất hết chữ đã gõ.
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        // Một mã cho cả lần đặt này: mạng chập chờn gửi lại cũng không thành hai đơn.
        requestId.current ||= crypto.randomUUID();
        f.set('requestId', requestId.current);
        startTransition(() => action(f));
      }}
      className="wrap grid gap-x-16 gap-y-10 py-10 md:py-14 lg:grid-cols-[1fr_26rem]"
      noValidate
    >
      <input type="hidden" name="lines" value={lines} />
      <div className="flex max-w-xl flex-col gap-5">
        <h2 className="text-2xl font-bold">Giao tới đâu</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Người nhận" error={on('customerName')}>
            {(p) => (
              <input {...p} name="customerName" autoComplete="name" required className="field" />
            )}
          </Field>
          <Field label="Số điện thoại" error={on('phone')}>
            {(p) => (
              <input
                {...p}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                className="field num"
              />
            )}
          </Field>
        </div>
        <Field label="Tỉnh thành" error={on('province')}>
          {(p) => (
            <select
              {...p}
              name="province"
              autoComplete="address-level1"
              required
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className="field"
            >
              <option value="">Chọn tỉnh thành…</option>
              <option value={home}>{home}</option>
              {PROVINCES.filter((x) => x !== home).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Địa chỉ" hint="Số nhà, tên đường, phường hoặc xã" error={on('address')}>
          {(p) => (
            <input {...p} name="address" autoComplete="street-address" required className="field" />
          )}
        </Field>
        <Field
          label="Lời nhắn cho shop"
          hint="Gói quà, vòng đầu nón, giờ nhận hàng… Bỏ trống cũng được."
          error={on('note')}
        >
          {(p) => <textarea {...p} name="note" maxLength={500} className="field" />}
        </Field>

        <fieldset className="mt-3">
          <legend className="text-2xl font-bold">Trả tiền</legend>
          <div className="mt-4 flex flex-col gap-2">
            <Pay
              value="cod"
              title="Khi nhận hàng"
              body="Đưa tiền mặt hoặc chuyển khoản cho người giao."
              checked
            />
            {bank ? (
              <Pay
                value="chuyen_khoan"
                title="Chuyển khoản trước"
                body="Đặt xong sẽ hiện mã QR, mở app ngân hàng quét là đủ số tiền và nội dung."
              />
            ) : null}
          </div>
          {on('paymentMethod') ? (
            <p className="text-do mt-2 font-semibold">{on('paymentMethod')}</p>
          ) : null}
        </fieldset>
      </div>

      <aside aria-label="Tóm tắt đơn" className="h-fit lg:sticky lg:top-28">
        <h2 className="text-2xl font-bold">Đơn của bạn</h2>
        <ul className="mt-2">
          {cart.map((l, i) => (
            <li key={l.key} className="border-line border-b py-4">
              <CartRow
                l={
                  fresh
                    ? { ...l, view: { ...l.view, price: fresh.lines[i].unitPrice || l.view.price } }
                    : l
                }
                problem={fresh?.lines[i].problem}
              />
            </li>
          ))}
        </ul>
        <dl
          className={`num mt-4 space-y-2 text-lg transition-opacity ${checking ? 'opacity-60' : ''}`}
        >
          <Row k="Tiền hàng" v={fresh ? money(fresh.subtotal) : '…'} />
          <Row
            k="Phí giao"
            v={
              !province
                ? 'chọn tỉnh thành'
                : fresh?.shipping == null
                  ? '…'
                  : fresh.shipping === 0
                    ? 'miễn phí'
                    : money(fresh.shipping)
            }
          />
          <div className="border-line flex items-baseline justify-between border-t pt-3 font-bold">
            <dt>Tổng cộng</dt>
            <dd className="text-3xl" aria-live="polite">
              {total === null ? '…' : money(total)}
            </dd>
          </div>
        </dl>
        {rest || quoteError ? (
          <p role="alert" className="text-do mt-4 rounded-[10px] bg-[#fdecee] p-4 font-semibold">
            {rest ?? quoteError}
          </p>
        ) : null}
        <button type="submit" disabled={pending || blocked} className="btn mt-5 w-full text-lg">
          {pending ? 'Đang gửi đơn…' : 'Đặt hàng'}
        </button>
        <p className="text-soft mt-3 text-[0.95rem]">
          {blocked
            ? 'Bạn chỉnh món bị báo đỏ ở trên rồi đặt tiếp nhé.'
            : 'Shop gọi hoặc nhắn xác nhận trước khi gói hàng.'}
        </p>
      </aside>
    </form>
  );
}
function Pay({
  value,
  title,
  body,
  checked,
}: {
  value: string;
  title: string;
  body: string;
  checked?: boolean;
}) {
  return (
    <label className="has-focus-visible:outline-coban relative flex cursor-pointer gap-3 rounded-[10px] p-4 shadow-[inset_0_0_0_1.5px_#8d86ad] has-checked:shadow-[inset_0_0_0_3px_var(--color-ink)] has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
      <input
        type="radio"
        name="paymentMethod"
        value={value}
        defaultChecked={checked}
        className="accent-ink mt-1 size-5 shrink-0"
      />
      <span>
        <span className="block font-bold">{title}</span>
        <span className="text-soft">{body}</span>
      </span>
    </label>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-soft">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
