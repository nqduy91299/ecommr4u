import 'server-only';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { cacheLife, cacheTag } from 'next/cache';
import { db, t } from '../db';
import { type Category, DEFAULT_SETTINGS, type ShopSettings } from '../domain';

export interface CardProduct {
  id: string;
  slug: string;
  name: string;
  category: Category;
  summary: string;
  price: number;
  compareAt: number | null;
  ground: string;
  model: string | null;
  allowCustom: boolean;
  customFee: number;
  leadDays: number;
  stock: number;
  createdAt: number;
  variants: { id: string; name: string; colors: string[]; image: string | null; stock: number }[];
}
export type FullProduct = CardProduct & {
  description: string;
  material: string;
  care: string;
  heightMm: number;
  widthMm: number;
};

/** Toàn bộ hàng đang bán. Trang tĩnh dùng chung một bản, xoá ngay khi kho hoặc giá đổi. */
export async function getCatalog(): Promise<FullProduct[]> {
  'use cache';
  cacheLife('days');
  cacheTag('catalog');
  const ps = await db
    .select()
    .from(t.products)
    .where(eq(t.products.status, 'hien'))
    .orderBy(asc(t.products.rank), asc(t.products.name));
  if (!ps.length) return [];
  const vs = await db
    .select()
    .from(t.variants)
    .where(inArray(t.variants.productId, ps.map((p) => p.id)))
    .orderBy(asc(t.variants.rank)); // prettier-ignore
  const by = Map.groupBy(vs, (v) => v.productId);
  return ps.flatMap((p) => {
    const list = by.get(p.id) ?? [];
    if (!list.length) return [];
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      summary: p.summary,
      description: p.description,
      material: p.material,
      care: p.care,
      heightMm: p.heightMm,
      widthMm: p.widthMm,
      price: p.price,
      compareAt: p.compareAt,
      ground: p.ground,
      model: p.model,
      allowCustom: p.allowCustom,
      customFee: p.customFee,
      leadDays: p.leadDays,
      createdAt: p.createdAt.getTime(),
      stock: list.reduce((s, v) => s + v.stock, 0),
      variants: list.map(({ id, name, colors, image, stock }) => ({
        id,
        name,
        colors,
        image,
        stock,
      })),
    };
  });
}

export async function getSettings(): Promise<ShopSettings> {
  'use cache';
  cacheLife('days');
  cacheTag('settings');
  const [r] = await db.select().from(t.settings).where(eq(t.settings.key, 'shop'));
  return { ...DEFAULT_SETTINGS, ...(r?.value as Partial<ShopSettings> | undefined) };
}

export interface PublicReview {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  ground: string;
  name: string;
  rating: number;
  body: string;
  photo: string | null;
  reply: string;
  createdAt: number;
}
export async function getReviews(): Promise<PublicReview[]> {
  'use cache';
  cacheLife('days');
  cacheTag('reviews', 'catalog');
  const rows = await db
    .select({
      r: t.reviews,
      name: t.products.name,
      slug: t.products.slug,
      ground: t.products.ground,
    })
    .from(t.reviews)
    .innerJoin(t.products, eq(t.products.id, t.reviews.productId))
    .where(and(eq(t.reviews.status, 'hien'), eq(t.products.status, 'hien')))
    .orderBy(desc(t.reviews.createdAt))
    .limit(200);
  return rows.map(({ r, name, slug, ground }) => ({
    id: r.id,
    productId: r.productId,
    productName: name,
    productSlug: slug,
    ground,
    name: r.name,
    rating: r.rating,
    body: r.body,
    photo: r.photo,
    reply: r.reply,
    createdAt: r.createdAt.getTime(),
  }));
}
