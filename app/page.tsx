import Link from 'next/link';
import { HowItWorks } from '@/components/shop/how-it-works';
import { ProductTile } from '@/components/shop/product-tile';
import { ReviewWall } from '@/components/shop/review-wall';
import { Shell } from '@/components/shop/shell';
import { Hero, type Scene } from '@/components/three/hero';
import { ShadeCard } from '@/components/three/shade-card';
import { getCatalog, getReviews, getSettings } from '@/lib/server/catalog';
import { SITE_URL } from '@/lib/site';

/** Ba món mở màn, chọn cho khác loại nhau và vừa cùng một khung hình. */
const OPENING = ['gau', 'xuong-rong', 'ech'];

export default async function Home() {
  const [all, reviews, shop] = await Promise.all([getCatalog(), getReviews(), getSettings()]);
  const scenes = OPENING.flatMap((m) => {
    const p = all.find((x) => x.model === m);
    return p
      ? [
          {
            slug: p.slug,
            name: p.name,
            price: p.price,
            ground: p.ground,
            variants: p.variants,
            model: m,
          } satisfies Scene,
        ]
      : [];
  });
  // Ô lớn dành cho món chưa xuất hiện ở phần mở đầu.
  const lead =
    all.find((p) => !OPENING.includes(p.model ?? '') && p.category !== all[0].category) ?? all[0];
  const shelf = lead ? [lead, ...all.filter((p) => p !== lead)].slice(0, 9) : [];
  const custom =
    all.find((p) => p.model === 'tho' && p.allowCustom) ??
    all.find((p) => p.model && p.allowCustom);

  return (
    <Shell flush={scenes.length > 0} ground={scenes[0]?.ground ?? '#FFC2D4'}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Store',
            name: shop.name,
            description: shop.tagline,
            url: SITE_URL,
            ...(shop.phone && { telephone: shop.phone }),
            ...(shop.address && { address: shop.address }),
          }).replace(/</g, '\\u003c'),
        }}
      />
      {scenes.length ? (
        <Hero scenes={scenes}>
          <h1 className="display text-[clamp(2.9rem,min(7vw,9.4svh),6.6rem)]">
            Một cuộn len, móc thành một người bạn
          </h1>
          <p className="mt-3 max-w-md text-lg md:mt-[clamp(0.5rem,2svh,1.25rem)] md:max-w-[min(28rem,41vw)] md:text-xl">
            Thú bông, hoa, túi và nón móc tay. Cuộn trang để thấy sợi tháo ra rồi móc thành món
            khác.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 md:mt-[clamp(1rem,3svh,1.75rem)]">
            <Link href="/cua-hang" className="btn">
              Xem cửa hàng
            </Link>
            <Link href="/phoi-mau" className="btn btn-line">
              Tự phối màu
            </Link>
          </div>
        </Hero>
      ) : null}

      <section aria-labelledby="dang-co" className="bg-paper text-ink pt-20 md:pt-28">
        <div className="wrap mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 md:mb-12">
          <h2 id="dang-co" className="display text-4xl md:text-6xl">
            Đang có ở tiệm
          </h2>
          <Link href="/cua-hang" className="py-2 text-lg font-semibold underline">
            Xem cả {all.length} món
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4">
          {shelf.map((p, i) => (
            <ProductTile key={p.id} p={p} big={i === 0} />
          ))}
        </div>
      </section>

      {custom?.model ? (
        <ShadeCard
          model={custom.model}
          name={custom.name}
          colors={custom.variants[0].colors}
          fee={custom.customFee}
        />
      ) : null}
      <HowItWorks shop={shop} />
      <ReviewWall reviews={reviews.slice(0, 5)} />
    </Shell>
  );
}
