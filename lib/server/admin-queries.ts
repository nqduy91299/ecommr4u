import 'server-only';
import { and, asc, count, desc, eq, inArray, isNull, like, lte, ne, or, sql } from 'drizzle-orm';
import { db, t } from '../db';
import { ORDER_STATUSES, type OrderStatus, fold } from '../domain';

/** Những việc đang chờ chủ shop, gom trong một lượt hỏi. */
export async function getTodo() {
  const [byStatus, unpaid, lowVariants, lowMaterials, pending] = await Promise.all([
    db.select({ s: t.orders.status, n: count() }).from(t.orders).groupBy(t.orders.status),
    db
      .select({ n: count(), sum: sql<number>`coalesce(sum(${t.orders.total}), 0)`.mapWith(Number) })
      .from(t.orders)
      .where(and(isNull(t.orders.paidAt), ne(t.orders.status, 'huy'))),
    db
      .select({
        id: t.products.id,
        name: t.products.name,
        variant: t.variants.name,
        stock: t.variants.stock,
      })
      .from(t.variants)
      .innerJoin(t.products, eq(t.products.id, t.variants.productId))
      .where(and(eq(t.products.status, 'hien'), lte(t.variants.stock, t.products.lowStock)))
      .orderBy(asc(t.variants.stock))
      .limit(6),
    db
      .select()
      .from(t.materials)
      .where(and(eq(t.materials.archived, false), lte(t.materials.stock, t.materials.lowStock)))
      .orderBy(asc(t.materials.stock))
      .limit(6),
    db.select({ n: count() }).from(t.reviews).where(eq(t.reviews.status, 'cho_duyet')),
  ]);
  const n = Object.fromEntries(byStatus.map((r) => [r.s, r.n])) as Partial<
    Record<OrderStatus, number>
  >;
  return { status: n, unpaid: unpaid[0], lowVariants, lowMaterials, pendingReviews: pending[0].n };
}

export const PAGE = 40;
export async function listOrders(o: { status?: string; q?: string; page: number }) {
  const q = o.q?.trim();
  const digits = q?.replace(/\D/g, '') ?? '';
  const where = and(
    (ORDER_STATUSES as readonly string[]).includes(o.status ?? '')
      ? eq(t.orders.status, o.status as OrderStatus)
      : undefined,
    o.status === 'chua_tra' ? and(isNull(t.orders.paidAt), ne(t.orders.status, 'huy')) : undefined,
    q
      ? or(
          like(t.orders.code, `%${q.toUpperCase()}%`),
          like(t.orders.customerName, `%${q}%`),
          digits.length >= 3 ? like(t.orders.phone, `%${digits}%`) : undefined,
        )
      : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db
      .select()
      .from(t.orders)
      .where(where)
      .orderBy(desc(t.orders.createdAt))
      .limit(PAGE)
      .offset((o.page - 1) * PAGE),
    db.select({ n: count() }).from(t.orders).where(where),
  ]);
  const items = rows.length
    ? await db
        .select({ orderId: t.orderItems.orderId, name: t.orderItems.name, qty: t.orderItems.qty })
        .from(t.orderItems)
        .where(inArray(t.orderItems.orderId, rows.map((r) => r.id)))
    : []; // prettier-ignore
  const by = Map.groupBy(items, (i) => i.orderId);
  return {
    total: total.n,
    rows: rows.map((r) => ({
      ...r,
      summary: (by.get(r.id) ?? [])
        .map((i) => (i.qty > 1 ? `${i.qty} ${i.name}` : i.name))
        .join(', '),
    })),
  };
}

export async function getOrder(id: string) {
  const [o] = await db.select().from(t.orders).where(eq(t.orders.id, id));
  if (!o) return null;
  const [items, events] = await Promise.all([
    db.select().from(t.orderItems).where(eq(t.orderItems.orderId, id)),
    db
      .select()
      .from(t.orderEvents)
      .where(eq(t.orderEvents.orderId, id))
      .orderBy(asc(t.orderEvents.createdAt)),
  ]);
  return { o, items, events };
}

export async function listProducts(q = '') {
  const [ps, vs] = await Promise.all([
    db.select().from(t.products).orderBy(asc(t.products.rank), asc(t.products.name)),
    db.select().from(t.variants).orderBy(asc(t.variants.rank)),
  ]);
  const by = Map.groupBy(vs, (v) => v.productId);
  const w = fold(q);
  return ps
    .filter((p) => !w || fold(p.name).includes(w))
    .map((p) => ({ ...p, variants: by.get(p.id) ?? [] }));
}
export type AdminProduct = Awaited<ReturnType<typeof listProducts>>[number];

export const listReviews = () =>
  db
    .select({ r: t.reviews, product: t.products.name, code: t.orders.code })
    .from(t.reviews)
    .innerJoin(t.products, eq(t.products.id, t.reviews.productId))
    .innerJoin(t.orders, eq(t.orders.id, t.reviews.orderId))
    .orderBy(
      sql`case ${t.reviews.status} when 'cho_duyet' then 0 else 1 end`,
      desc(t.reviews.createdAt),
    )
    .limit(200);
