import { AdminPage } from '@/components/admin/admin-page';
import type { Metadata } from 'next';
import { ReviewDesk } from '@/components/admin/review-desk';
import { Empty, PageHead } from '@/components/admin/ui';
import { listReviews } from '@/lib/server/admin-queries';
import { requireAdmin } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Đánh giá' };

export default function Page() {
  return (
    <AdminPage at="danh-gia">
      <Reviews />
    </AdminPage>
  );
}

async function Reviews() {
  await requireAdmin();
  const list = await listReviews();
  return (
    <div className="max-w-4xl">
      <PageHead title="Đánh giá" />
      {list.length ? (
        <ul className="divide-line divide-y">
          {list.map(({ r, product, code }) => (
            <ReviewDesk
              key={r.id}
              r={{
                id: r.id,
                name: r.name,
                rating: r.rating,
                body: r.body,
                photo: r.photo,
                reply: r.reply,
                status: r.status,
                at: r.createdAt.getTime(),
                product,
                code,
              }}
            />
          ))}
        </ul>
      ) : (
        <Empty title="Chưa có lời kể nào">
          Khách đã nhận hàng gửi từ trang Khách kể. Lời kể nằm ở đây chờ bạn duyệt trước khi hiện ra
          ngoài.
        </Empty>
      )}
    </div>
  );
}
