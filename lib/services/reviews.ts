import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { orderItems, orders, reviews } from '../db/schema';
import { write } from '../db/write';
import { UserError } from './errors';

/** Chỉ người đã nhận hàng mới kể được, và mỗi món trong đơn kể một lần. */
export async function addReview(
  db: Db,
  i: {
    code: string;
    phone: string;
    productId: string;
    name: string;
    rating: number;
    body: string;
    photo: string | null;
  },
) {
  const [o] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.code, i.code.trim().toUpperCase()), eq(orders.phone, i.phone)));
  if (!o) throw new UserError('Không có đơn nào khớp mã và số điện thoại này.', 'code');
  if (o.status !== 'hoan_tat')
    throw new UserError('Đơn chưa giao xong. Bạn nhận hàng rồi kể cho shop nghe nhé.', 'code');
  const [item] = await db
    .select({ id: orderItems.id })
    .from(orderItems)
    .where(and(eq(orderItems.orderId, o.id), eq(orderItems.productId, i.productId)));
  if (!item) throw new UserError('Món này không có trong đơn vừa nhập.', 'productId');
  const r = await write(db, () =>
    db
      .insert(reviews)
      .values({
        productId: i.productId,
        orderId: o.id,
        name: i.name,
        rating: i.rating,
        body: i.body,
        photo: i.photo,
      })
      .onConflictDoNothing()
      .returning({ id: reviews.id }),
  );
  if (!r.length) throw new UserError('Bạn đã kể về món này rồi. Cảm ơn bạn!', 'productId');
}
