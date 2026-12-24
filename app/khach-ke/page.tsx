import type { Metadata } from 'next';
import { ReviewCard } from '@/components/shop/review-card';
import { ReviewForm } from '@/components/shop/review-form';
import { Shell } from '@/components/shop/shell';
import { inkOn } from '@/lib/color';
import { getCatalog, getReviews } from '@/lib/server/catalog';

export const metadata: Metadata = {
  title: 'Khách kể',
  description: 'Trải nghiệm thật của người đã nhận hàng, kèm ảnh chụp tại nhà.',
  alternates: { canonical: '/khach-ke' },
};

export default async function Stories() {
  const [reviews, all] = await Promise.all([getReviews(), getCatalog()]);
  return (
    <Shell ground="#FF7F6B">
      <div className="wrap pt-10 pb-12 md:pt-16 md:pb-16">
        <h1 className="display text-5xl md:text-7xl">Khách kể</h1>
        <p className="mt-5 max-w-xl text-lg md:text-xl">
          Chỉ đơn đã giao xong mới gửi được lời kể, nên mỗi câu ở đây đều từ người cầm món thật trên
          tay.
        </p>
      </div>
      <div className="bg-paper text-ink flex-1">
        <div className="wrap grid gap-x-16 gap-y-14 py-12 md:py-16 lg:grid-cols-[1fr_27rem]">
          <section aria-label="Lời kể" className="max-lg:order-2">
            {reviews.length ? (
              <div className="columns-1 gap-5 sm:columns-2">
                {reviews.map((r) => (
                  <ReviewCard key={r.id} r={r} ink={inkOn(r.ground)} />
                ))}
              </div>
            ) : (
              <div className="max-w-md">
                <h2 className="display text-3xl">Chưa có ai kể</h2>
                <p className="text-soft mt-3 text-lg">
                  Bạn đã nhận hàng rồi thì mở hàng giúp shop nhé. Có ảnh chụp ở nhà càng vui.
                </p>
              </div>
            )}
          </section>
          <section
            id="ke"
            aria-labelledby="ke-tieu-de"
            className="h-fit scroll-mt-28 lg:sticky lg:top-28"
          >
            <h2 id="ke-tieu-de" className="display text-3xl">
              Kể về món của bạn
            </h2>
            <ReviewForm products={all.map(({ id, name }) => ({ id, name }))} />
          </section>
        </div>
      </div>
    </Shell>
  );
}
