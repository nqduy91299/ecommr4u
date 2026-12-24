import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/shop/checkout-form';
import { Shell } from '@/components/shop/shell';
import { getSettings } from '@/lib/server/catalog';

export const metadata: Metadata = { title: 'Đặt hàng', robots: { index: false } };

export default async function Checkout() {
  const s = await getSettings();
  return (
    <Shell ground="#A8E0C2">
      <div className="wrap pt-8 pb-8 md:pt-12">
        <h1 className="display text-5xl md:text-6xl">Đặt hàng</h1>
      </div>
      <div className="bg-paper text-ink flex-1">
        <CheckoutForm bank={!!(s.bankBin && s.bankAccount)} home={s.province} />
      </div>
    </Shell>
  );
}
