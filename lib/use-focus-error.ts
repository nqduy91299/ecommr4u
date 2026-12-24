'use client';
import { useEffect, useRef } from 'react';

/** Khi máy chủ trả lỗi ở một ô, đưa con trỏ về đúng ô đó. */
export function useFocusError(field: string | undefined, stamp: unknown) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!field) return;
    form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(field)}"]`)?.focus();
  }, [field, stamp]);
  return form;
}
