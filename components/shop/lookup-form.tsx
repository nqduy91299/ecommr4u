'use client';
import { startTransition, useActionState } from 'react';
import { lookupOrder } from '@/lib/server/shop-actions';
import { useFormErrors } from '@/lib/use-focus-error';
import { Field } from './field';

export function LookupForm() {
  const [state, action, pending] = useActionState(lookupOrder, null);
  const { form, on, rest, onInput } = useFormErrors(state);
  return (
    <form
      ref={form}
      noValidate
      onInput={onInput}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      className="bg-paper text-ink flex h-fit flex-col gap-5 p-6 md:p-10"
    >
      <Field label="Mã đơn" error={on('code')}>
        {(p) => (
          <input
            {...p}
            name="code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="MC7K3F9Q…"
            maxLength={12}
            required
            className="field num uppercase placeholder:normal-case"
          />
        )}
      </Field>
      <Field label="Số điện thoại đã đặt" error={on('phone')}>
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
      {rest ? (
        <p role="alert" className="text-do font-semibold">
          {rest}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="btn">
        {pending ? 'Đang tìm…' : 'Xem đơn'}
      </button>
    </form>
  );
}
