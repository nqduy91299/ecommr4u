import Link from 'next/link';
import { Shell } from '@/components/shop/shell';

export default function NotFound() {
  return (
    <Shell ground="#F7B71D">
      <div className="wrap max-w-3xl flex-1 py-20 md:py-32">
        <h1 className="display text-5xl md:text-7xl">Tuột mất một mũi rồi</h1>
        <p className="mt-5 text-xl">Trang này không có, hoặc món này shop đã ngưng bán.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/cua-hang" className="btn">
            Xem cửa hàng
          </Link>
          <Link href="/don-hang" className="btn btn-line">
            Tra đơn hàng
          </Link>
        </div>
      </div>
    </Shell>
  );
}
