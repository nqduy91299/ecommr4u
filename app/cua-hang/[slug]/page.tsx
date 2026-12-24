import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductTile } from '@/components/shop/product-tile';
import { ProductView } from '@/components/shop/product-view';
import { ReviewCard } from '@/components/shop/review-card';
import { Shell } from '@/components/shop/shell';
import { Stars } from '@/components/shop/stars';
import { inkOn } from '@/lib/color';
import { CATEGORY_LABEL, money } from '@/lib/domain';
import { getCatalog, getReviews, getSettings } from '@/lib/server/catalog';
import { SITE_URL } from '@/lib/site';

export async function generateStaticParams() {
  const all = await getCatalog();
  return all.length ? all.map((p) => ({ slug: p.slug })) : [{ slug: '_' }];
}
const find = async (params: PageProps<'/cua-hang/[slug]'>['params']) => {
  const [{ slug }, all] = await Promise.all([params, getCatalog()]);
  return { all, p: all.find((x) => x.slug === slug) };
};
export async function generateMetadata({
  params,
}: PageProps<'/cua-hang/[slug]'>): Promise<Metadata> {
  const { p } = await find(params);
  if (!p) return { title: 'Không tìm thấy món này' };
  return {
    title: p.name,
    description: `${p.summary} ${money(p.price)}.`,
    alternates: { canonical: `/cua-hang/${p.slug}` },
  };
}

export default async function ProductPage({ params }: PageProps<'/cua-hang/[slug]'>) {
  const { p, all } = await find(params);
  if (!p) notFound();
  const [reviews, shop] = await Promise.all([getReviews(), getSettings()]);
  const mine = reviews.filter((r) => r.productId === p.id);
  const avg = mine.length ? mine.reduce((s, r) => s + r.rating, 0) / mine.length : 0;
  const related = [
    ...all.filter((x) => x.category === p.category && x.id !== p.id),
    ...all.filter((x) => x.category !== p.category),
  ].slice(0, 4);
  const cm = (mm: number) => `${(mm / 10).toLocaleString('vi-VN')} cm`;
  const facts = [
    ['Chất liệu', p.material],
    [
      'Kích thước',
      [p.heightMm && `cao ${cm(p.heightMm)}`, p.widthMm && `rộng ${cm(p.widthMm)}`]
        .filter(Boolean)
        .join(', '),
    ],
    ['Giặt', p.care],
    [
      'Giao hàng',
      `${shop.province} ${money(shop.shipLocal)}, nơi khác ${money(shop.shipFar)}${shop.freeShipFrom ? `, miễn phí từ ${money(shop.freeShipFrom)}` : ''}`,
    ],
  ].filter(([, v]) => v);

  return (
    <Shell ground={p.ground}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: p.name,
            description: p.description || p.summary,
            sku: p.slug,
            image: p.variants.flatMap((v) => (v.image ? [new URL(v.image, SITE_URL).href] : [])),
            category: CATEGORY_LABEL[p.category],
            material: p.material || undefined,
            brand: { '@type': 'Brand', name: shop.name },
            ...(mine.length && {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: avg.toFixed(1),
                reviewCount: mine.length,
              },
            }),
            offers: {
              '@type': 'Offer',
              url: `${SITE_URL}/cua-hang/${p.slug}`,
              price: p.price,
              priceCurrency: 'VND',
              availability: `https://schema.org/${p.stock > 0 ? 'InStock' : p.allowCustom ? 'MadeToOrder' : 'OutOfStock'}`,
            },
          }).replace(/</g, '\\u003c'),
        }}
      />
      <ProductView p={p}>
        <nav aria-label="Vị trí" className="text-soft flex flex-wrap gap-x-2">
          <Link href="/cua-hang" className="hover:underline">
            Cửa hàng
          </Link>
          <span aria-hidden>/</span>
          <Link href={`/cua-hang?loai=${p.category}`} className="hover:underline">
            {CATEGORY_LABEL[p.category]}
          </Link>
        </nav>
        <h1 className="display mt-3 text-4xl md:text-[3.4rem]">{p.name}</h1>
        {mine.length ? (
          <a href="#khach-ke" className="mt-3 flex w-fit items-center gap-2 hover:underline">
            <Stars n={avg} />
            {mine.length} lời kể
          </a>
        ) : null}
        <p className="mt-4 text-lg md:text-xl">{p.summary}</p>
      </ProductView>

      <section className="bg-paper text-ink">
        <div className="wrap grid gap-x-16 gap-y-10 py-16 md:grid-cols-2 md:py-24">
          <div>
            <h2 className="display text-3xl md:text-4xl">Món này móc thế nào</h2>
            <p className="mt-4 max-w-prose text-lg whitespace-pre-line">{p.description}</p>
          </div>
          <dl className="divide-line border-line divide-y border-y text-lg">
            {facts.map(([k, v]) => (
              <div key={k} className="grid gap-1 py-4 sm:grid-cols-[8rem_1fr] sm:gap-4">
                <dt className="font-bold">{k}</dt>
                <dd className="text-pretty">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        {mine.length ? (
          <div id="khach-ke" className="wrap scroll-mt-24 pb-16 md:pb-24">
            <h2 className="display mb-8 text-3xl md:text-4xl">Khách kể về {p.name}</h2>
            <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
              {mine.slice(0, 9).map((r) => (
                <ReviewCard key={r.id} r={r} ink={inkOn(r.ground)} />
              ))}
            </div>
          </div>
        ) : null}
        <h2 className="wrap display mb-6 text-3xl md:text-4xl">Để cạnh cũng hợp</h2>
        <div className="grid grid-cols-2 md:grid-cols-4">
          {related.map((r) => (
            <ProductTile key={r.id} p={r} />
          ))}
        </div>
      </section>
    </Shell>
  );
}
