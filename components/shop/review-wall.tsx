import Link from 'next/link';
import { inkOn } from '@/lib/color';
import type { PublicReview } from '@/lib/server/catalog';
import { ReviewCard } from './review-card';

export function ReviewWall({ reviews }: { reviews: PublicReview[] }) {
  return (
    <section aria-labelledby="khach-ke" className="bg-paper text-ink py-20 md:py-28">
      <div className="wrap">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="khach-ke" className="display text-4xl md:text-6xl">
            Khách kể
          </h2>
          {reviews.length ? (
            <Link href="/khach-ke" className="py-2 text-lg font-semibold underline">
              Đọc tất cả
            </Link>
          ) : null}
        </div>
        {reviews.length ? (
          <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
            {reviews.map((r) => (
              <ReviewCard key={r.id} r={r} ink={inkOn(r.ground)} />
            ))}
          </div>
        ) : (
          <div className="max-w-2xl">
            <p className="text-soft text-xl">
              Chưa có ai kể, vì shop chỉ đăng lời của người đã nhận hàng. Bạn mua rồi thì kể shop
              nghe, kèm ảnh càng vui.
            </p>
            <Link href="/khach-ke#ke" className="btn mt-6">
              Kể về món bạn đã mua
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
