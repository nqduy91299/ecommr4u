import type { Metadata } from 'next';
import { LookupForm } from '@/components/shop/lookup-form';
import { Shell } from '@/components/shop/shell';

export const metadata: Metadata = {
  title: 'Tra đơn hàng',
  description: 'Xem đơn đang ở bước nào bằng mã đơn và số điện thoại.',
};

export default function Lookup() {
  return (
    <Shell ground="#B79AE0">
      <div className="wrap grid flex-1 content-start gap-10 py-12 md:grid-cols-2 md:gap-16 md:py-24">
        <div>
          <h1 className="display text-5xl md:text-7xl">Đơn của bạn đang ở đâu</h1>
          <p className="mt-5 max-w-md text-lg md:text-xl">
            Mã đơn bắt đầu bằng MC, shop đã hiện ngay sau khi bạn đặt.
          </p>
        </div>
        <LookupForm />
      </div>
    </Shell>
  );
}
