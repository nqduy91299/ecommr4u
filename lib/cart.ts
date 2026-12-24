'use client';
import { useSyncExternalStore } from 'react';

export interface CartLine {
  key: string;
  productId: string;
  variantId: string | null;
  custom: { colors: string[]; tag?: string } | null;
  qty: number;
  /** Bản chụp để hiện ngay; giá thật luôn được máy chủ tính lại. */
  view: {
    slug: string;
    name: string;
    variantName: string;
    image: string | null;
    ground: string;
    price: number;
  };
}

const KEY = 'gio-hang:v1';
const EMPTY: CartLine[] = [];
let lines: CartLine[] | null = null;
const subs = new Set<() => void>();

function read(): CartLine[] {
  if (lines) return lines;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    lines = Array.isArray(raw) ? (raw as CartLine[]) : [];
  } catch {
    lines = [];
  }
  return lines;
}
function save(next: CartLine[]) {
  lines = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Chế độ ẩn danh có thể chặn lưu; giỏ vẫn sống trong phiên này.
  }
  subs.forEach((f) => f());
}
function subscribe(f: () => void) {
  subs.add(f);
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    lines = null;
    f();
  };
  addEventListener('storage', other);
  return () => {
    subs.delete(f);
    removeEventListener('storage', other);
  };
}
export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const useCartCount = () =>
  useSyncExternalStore(
    subscribe,
    () => read().reduce((s, l) => s + l.qty, 0),
    () => 0,
  );

export function addToCart(l: Omit<CartLine, 'key'>) {
  const key = [l.productId, l.variantId ?? '', l.custom ? JSON.stringify(l.custom) : ''].join('|');
  const cur = read();
  const at = cur.findIndex((x) => x.key === key);
  save(
    at < 0
      ? [...cur, { ...l, key }]
      : cur.map((x, i) => (i === at ? { ...x, ...l, qty: Math.min(20, x.qty + l.qty) } : x)),
  );
  dispatchEvent(new Event('mo-gio-hang'));
}
export const setQty = (key: string, qty: number) =>
  save(
    qty < 1
      ? read().filter((l) => l.key !== key)
      : read().map((l) => (l.key === key ? { ...l, qty } : l)),
  );
export const clearCart = () => save([]);
