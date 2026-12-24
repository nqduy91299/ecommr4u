import Link from 'next/link';
import { ViewTransition } from 'react';
import { inkOn } from '@/lib/color';
import { money } from '@/lib/domain';
import type { CardProduct } from '@/lib/server/catalog';
import { ProductImage } from './product-image';

/** Một ô trong "thẻ màu len": nền màu riêng, sát nhau, rê chuột thì hiện phối màu khác. */
export function ProductTile({
  p,
  big,
  priority,
  morph = true,
}: {
  p: CardProduct;
  big?: boolean;
  priority?: boolean;
  morph?: boolean;
}) {
  const [first, second] = p.variants;
  const sizes = big ? '(min-width: 48rem) 50vw, 100vw' : '(min-width: 48rem) 25vw, 50vw';
  const img = (
    <ProductImage
      src={first.image}
      alt={`${p.name}, ${first.name}`}
      sizes={sizes}
      priority={priority}
      className="size-full transition-opacity duration-300 group-hover:opacity-[var(--swap)]"
    />
  );
  return (
    <Link
      href={`/cua-hang/${p.slug}`}
      style={
        {
          background: p.ground,
          color: inkOn(p.ground),
          '--swap': second?.image ? 0 : 1,
        } as React.CSSProperties
      }
      className={`group relative isolate flex flex-col overflow-hidden focus-visible:z-10 focus-visible:rounded-none focus-visible:outline-offset-[-6px] focus-visible:outline-current ${big ? 'col-span-2 row-span-2' : ''}`}
    >
      <span className="relative block aspect-square">
        {morph ? (
          <ViewTransition name={`sp-${p.slug}`} share="san-pham">
            {img}
          </ViewTransition>
        ) : (
          img
        )}
        {second?.image ? (
          <span
            aria-hidden
            className="absolute inset-0 hidden opacity-0 transition-opacity duration-300 group-hover:opacity-100 md:block"
          >
            <ProductImage src={second.image} alt="" sizes={sizes} className="size-full" />
          </span>
        ) : null}
      </span>
      <span
        className={`flex flex-1 flex-col gap-0.5 px-4 pb-4 md:px-5 md:pb-5 ${big ? 'md:absolute md:inset-x-0 md:bottom-0' : ''}`}
      >
        <span
          className={`leading-snug font-bold ${big ? 'display text-3xl font-normal md:text-5xl' : 'text-base md:text-lg'}`}
        >
          {p.name}
        </span>
        <span
          className={`num mt-auto ${big ? 'text-lg md:text-xl' : 'text-[0.95rem] md:text-base'}`}
        >
          {money(p.price)}
          {p.compareAt && p.compareAt > p.price ? (
            <s className="ml-2 opacity-70">{money(p.compareAt)}</s>
          ) : null}
          {p.stock === 0 ? <span className="ml-2 font-bold">Tạm hết</span> : null}
        </span>
      </span>
    </Link>
  );
}
