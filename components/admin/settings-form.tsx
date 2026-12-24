'use client';
import { startTransition, useActionState, useState } from 'react';
import { Field } from '@/components/shop/field';
import { PROVINCES, type ShopSettings, number } from '@/lib/domain';
import { saveSettings } from '@/lib/server/admin-actions';
import { useFocusError } from '@/lib/use-focus-error';
import { BANKS } from '@/lib/vietqr';

export function SettingsForm({ s }: { s: ShopSettings }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  const err = state && !state.ok ? state : null;
  const form = useFocusError(err?.field, state);
  const text = (
    k: keyof ShopSettings,
    label: string,
    hint?: string,
    extra?: React.InputHTMLAttributes<HTMLInputElement>,
  ) => (
    <Field label={label} hint={hint} error={err?.field === k ? err.error : undefined}>
      {(p) => (
        <input
          {...p}
          name={k}
          defaultValue={String(s[k])}
          autoComplete="off"
          className="field"
          {...extra}
        />
      )}
    </Field>
  );
  const cash = (
    k: 'shipLocal' | 'shipFar' | 'freeShipFrom' | 'openingCash' | 'openingBank',
    label: string,
    hint?: string,
  ) => (
    <Field label={label} hint={hint} error={err?.field === k ? err.error : undefined}>
      {(p) => <Cash {...p} name={k} value={s[k]} />}
    </Field>
  );
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      className="space-y-10"
    >
      <Group title="Shop">
        {text('name', 'Tên shop')}
        {text('tagline', 'Một câu giới thiệu')}
        {text('phone', 'Điện thoại', 'Hiện ở chân trang', { type: 'tel', inputMode: 'tel' })}
        {text('zalo', 'Số Zalo', undefined, { inputMode: 'tel' })}
        {text('facebook', 'Trang Facebook', undefined, {
          type: 'url',
          placeholder: 'https://facebook.com/…',
        })}
        {text('address', 'Địa chỉ')}
      </Group>
      <Group title="Giao hàng">
        <Field label="Shop ở tỉnh thành" error={err?.field === 'province' ? err.error : undefined}>
          {(p) => (
            <select {...p} name="province" defaultValue={s.province} className="field">
              {PROVINCES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </Field>
        {cash('freeShipFrom', 'Miễn phí giao từ', 'Để 0 nếu không áp dụng')}
        {cash('shipLocal', 'Phí giao trong tỉnh')}
        {cash('shipFar', 'Phí giao nơi khác')}
      </Group>
      <Group
        title="Nhận chuyển khoản"
        body="Điền xong thì trang đặt hàng có thêm cách chuyển khoản, kèm mã VietQR điền sẵn số tiền và mã đơn."
      >
        <Field label="Ngân hàng" error={err?.field === 'bankBin' ? err.error : undefined}>
          {(p) => (
            <select {...p} name="bankBin" defaultValue={s.bankBin} className="field">
              <option value="">Chưa nhận chuyển khoản</option>
              {BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        {text('bankAccount', 'Số tài khoản', undefined, {
          inputMode: 'numeric',
          spellCheck: false,
        })}
        {text('bankHolder', 'Tên chủ tài khoản')}
      </Group>
      <Group title="Số dư đầu kỳ" body="Tiền có sẵn trước khi bắt đầu ghi sổ ở đây.">
        {cash('openingCash', 'Tiền mặt')}
        {cash('openingBank', 'Ngân hàng')}
      </Group>
      <div className="border-line bg-paper sticky bottom-16 flex items-center gap-4 border-t py-4 lg:bottom-0">
        <button type="submit" disabled={pending} className="btn">
          {pending ? 'Đang lưu…' : 'Lưu cài đặt'}
        </button>
        <p role="status" className={`font-semibold ${err ? 'text-do' : 'text-la'}`}>
          {err ? err.error : state?.ok ? 'Đã lưu, trang cửa hàng cập nhật rồi.' : ''}
        </p>
      </div>
    </form>
  );
}
function Group({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="text-xl font-bold">{title}</legend>
      {body ? <p className="text-soft mt-1">{body}</p> : null}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
function Cash({ value, ...p }: { value: number; name: string; id: string }) {
  const [v, setV] = useState(number(value));
  return (
    <input
      {...p}
      inputMode="numeric"
      autoComplete="off"
      value={v}
      onChange={(e) => setV(number(Number(e.target.value.replace(/\D/g, '').slice(0, 10)) || 0))}
      className="field num"
    />
  );
}
