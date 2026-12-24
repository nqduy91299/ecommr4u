import { Suspense } from 'react';
import { AdminNav } from './nav';

/**
 * Khung trang quản lý. Thanh điều hướng nằm trong phần tĩnh nên hiện ngay lập tức, còn số liệu
 * (cần phiên đăng nhập) chảy vào sau.
 */
export function AdminPage({ at, children }: { at: string; children: React.ReactNode }) {
  return (
    <div className="bg-paper min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <AdminNav at={at} />
      <main className="min-w-0 px-5 pt-6 pb-28 md:px-8 lg:pt-8 lg:pb-16">
        <Suspense
          fallback={
            <div role="status" aria-label="Đang tải" className="max-w-5xl">
              <div className="skeleton h-9 w-52" />
              <div className="skeleton mt-8 h-28" />
              <div className="skeleton mt-4 h-72" />
            </div>
          }
        >
          {children}
        </Suspense>
      </main>
    </div>
  );
}
