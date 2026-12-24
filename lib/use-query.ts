'use client';
import { useSyncExternalStore } from 'react';

const EVENT = 'doi-duong-dan';
const subscribe = (f: () => void) => {
  addEventListener('popstate', f);
  addEventListener(EVENT, f);
  return () => {
    removeEventListener('popstate', f);
    removeEventListener(EVENT, f);
  };
};
/** Đọc và ghi tham số trên URL mà không gọi lại máy chủ. */
export function useQuery() {
  const raw = useSyncExternalStore(
    subscribe,
    () => location.search,
    () => '',
  );
  return new URLSearchParams(raw);
}
export function setQuery(next: Record<string, string | null>) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(next)) {
    if (v === null) u.searchParams.delete(k);
    else u.searchParams.set(k, v);
  }
  history.replaceState(history.state, '', u);
  dispatchEvent(new Event(EVENT));
}
