'use client';
import { useEffect, useRef, useState } from 'react';
import type { Result } from './server/action';

/**
 * Lỗi của form: đưa con trỏ về đúng ô sai, và ẩn lỗi ngay khi khách bắt đầu sửa ô đó.
 * `on(tên ô)` trả câu lỗi của riêng ô ấy; `rest` là lỗi không gắn với ô nào.
 */
export function useFormErrors(state: Result<unknown> | null, own: string[] = []) {
  const form = useRef<HTMLFormElement>(null);
  const [fixed, setFixed] = useState<{ state: unknown; field: string } | null>(null);
  const err = state && !state.ok ? state : null;
  const field = err?.field;
  useEffect(() => {
    if (field) form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(field)}"]`)?.focus();
  }, [field, state]);
  const cleared = fixed?.state === state && fixed.field === field;
  return {
    form,
    on: (name: string) => (field === name && !cleared ? err?.error : undefined),
    rest: err && (!field || own.includes(field)) ? err.error : undefined,
    onInput: (e: React.InputEvent<HTMLFormElement> | React.FormEvent<HTMLFormElement>) => {
      const name = (e.target as HTMLInputElement).name;
      if (field && name === field && !cleared) setFixed({ state, field: name });
    },
  };
}
export const useFocusError = (field: string | undefined, stamp: unknown) => {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (field) form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(field)}"]`)?.focus();
  }, [field, stamp]);
  return form;
};
