'use client';
import { useActionState } from 'react';
import { Field } from '@/components/shop/field';
import { login } from '@/lib/server/admin-actions';

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  const err = state && !state.ok ? state.error : undefined;
  return (
    <form action={action} className="mt-6 flex flex-col gap-4">
      <Field label="Mật khẩu" error={err}>
        {(p) => (
          <input
            {...p}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="field"
          />
        )}
      </Field>
      <button type="submit" disabled={pending} className="btn">
        {pending ? 'Đang mở…' : 'Đăng nhập'}
      </button>
    </form>
  );
}
