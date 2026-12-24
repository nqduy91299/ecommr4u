import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { CatalogFilters } from '@/components/shop/catalog-filters';
import { ProductTile } from '@/components/shop/product-tile';
import { Shell } from '@/components/shop/shell';
import { CATEGORIES, CATEGORY_LABEL, type Category, fold } from '@/lib/domain';
import { getCatalog } from '@/lib/server/catalog';

export const metadata: Metadata = {
  title: 'Cửa hàng',
  description:
    'Thú bông, hoa, túi, nón và đồ nhỏ móc len làm tay. Lọc theo loại, giá và tìm theo tên.',
  alternates: { canonical: '/cua-hang' },
};

const SORTS = {
  goi_y: 'Shop gợi ý',
  gia_tang: 'Giá thấp trước',
  gia_giam: 'Giá cao trước',
  moi: 'Mới nhất',
} as const;
type Sort = keyof typeof SORTS;

export default function Catalog({ searchParams }: PageProps<'/cua-hang'>) {
  return (
    <Shell ground="#8FCBF2">
      <div className="wrap pt-8 pb-8 md:pt-14 md:pb-10">
        <h1 className="display text-5xl md:text-7xl">Cửa hàng</h1>
        <Suspense fallback={<div className="mt-7 h-30 md:h-12" />}>
          <Filters searchParams={searchParams} />
        </Suspense>
      </div>
      <div className="bg-paper text-ink flex-1">
        <Suspense fallback={<GridSkeleton />}>
          <Grid searchParams={searchParams} />
        </Suspense>
      </div>
    </Shell>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
async function read(searchParams: PageProps<'/cua-hang'>['searchParams']) {
  const s = await searchParams;
  const loai = one(s.loai);
  const xep = one(s.xep);
  return {
    q: one(s.q).slice(0, 60),
    loai: (CATEGORIES as readonly string[]).includes(loai) ? (loai as Category) : null,
    xep: (xep in SORTS ? xep : 'goi_y') as Sort,
  };
}

async function Filters({ searchParams }: Pick<PageProps<'/cua-hang'>, 'searchParams'>) {
  const f = await read(searchParams);
  return (
    <CatalogFilters
      {...f}
      categories={CATEGORIES.map((id) => ({ id, label: CATEGORY_LABEL[id] }))}
      sorts={Object.entries(SORTS).map(([id, label]) => ({ id, label }))}
    />
  );
}

async function Grid({ searchParams }: Pick<PageProps<'/cua-hang'>, 'searchParams'>) {
  const [{ q, loai, xep }, all] = await Promise.all([read(searchParams), getCatalog()]);
  const words = fold(q).split(' ').filter(Boolean);
  const list = all.filter((p) => {
    if (loai && p.category !== loai) return false;
    if (!words.length) return true;
    const hay = fold(
      `${p.name} ${p.summary} ${CATEGORY_LABEL[p.category]} ${p.variants.map((v) => v.name).join(' ')}`,
    );
    return words.every((w) => hay.includes(w));
  });
  // Khớp ngay trong tên thì đứng trước khớp ở mô tả hay tên màu.
  if (words.length) {
    const inName = (p: (typeof list)[number]) => words.every((w) => fold(p.name).includes(w));
    list.sort((a, b) => Number(inName(b)) - Number(inName(a)));
  }
  if (xep === 'gia_tang') list.sort((a, b) => a.price - b.price);
  if (xep === 'gia_giam') list.sort((a, b) => b.price - a.price);
  if (xep === 'moi') list.sort((a, b) => b.createdAt - a.createdAt);

  if (!list.length)
    return (
      <div className="wrap max-w-2xl py-20">
        <h2 className="display text-4xl">
          {q ? `Chưa có món nào tên “${q}”` : 'Mục này chưa có món nào'}
        </h2>
        <p className="text-soft mt-4 text-lg">
          {all.length
            ? 'Bạn thử từ khác, hoặc xem hết những gì tiệm đang có.'
            : 'Shop đang chuẩn bị hàng, bạn ghé lại sau nhé.'}
        </p>
        {all.length ? (
          <Link href="/cua-hang" className="btn mt-6">
            Xem tất cả {all.length} món
          </Link>
        ) : null}
      </div>
    );
  return (
    <>
      <p className="sr-only" role="status">
        {list.length} món
      </p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {list.map((p, i) => (
          <ProductTile key={p.id} p={p} priority={i < 2} />
        ))}
      </div>
    </>
  );
}
function GridSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="aspect-[4/5]"
          style={{ background: i % 2 ? '#f5f3fb' : '#ece8f6' }}
        />
      ))}
    </div>
  );
}
