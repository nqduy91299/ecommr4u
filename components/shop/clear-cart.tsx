'use client';
import { useEffect } from 'react';
import { clearCart } from '@/lib/cart';

/** Đơn đã vào sổ thì mới dọn giỏ, rồi bỏ dấu "mới" để tải lại trang không dọn nhầm. */
export function ClearCart() {
  useEffect(() => {
    clearCart();
    const u = new URL(location.href);
    u.searchParams.delete('moi');
    history.replaceState(history.state, '', u);
  }, []);
  return null;
}
