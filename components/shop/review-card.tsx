import Image from 'next/image';
import Link from 'next/link';
import { showDate } from '@/lib/domain';
import type { PublicReview } from '@/lib/server/catalog';
import { Stars } from './stars';

export function ReviewCard({ r, ink }: { r: PublicReview; ink: string }) {
  return (
    <article style={{ background: r.ground, color: ink }} className="mb-5 break-inside-avoid">
      {r.photo ? (
        <Image
          src={r.photo}
          alt={`Ảnh ${r.productName} do ${r.name} chụp`}
          width={800}
          height={800}
          sizes="(min-width: 64rem) 33vw, 100vw"
          className="h-auto w-full"
        />
      ) : null}
      <div className="p-5 md:p-6">
        <Stars n={r.rating} />
        <p className="mt-3 text-lg break-words whitespace-pre-line">{r.body}</p>
        <p className="mt-4 font-bold">{r.name}</p>
        <p className="text-[0.95rem]">
          mua{' '}
          <Link href={`/cua-hang/${r.productSlug}`} className="underline">
            {r.productName}
          </Link>
          , {showDate(r.createdAt)}
        </p>
        {r.reply ? (
          <p className="mt-4 border-t border-current/30 pt-4">Shop trả lời: {r.reply}</p>
        ) : null}
      </div>
    </article>
  );
}
