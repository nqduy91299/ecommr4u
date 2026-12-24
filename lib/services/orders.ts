import { randomBytes, randomInt } from 'node:crypto';
import { and, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import type { Db, Tx } from '../db/client';
import {
  type CustomSpec,
  ledger,
  orderEvents,
  orderItems,
  orders,
  products,
  variants,
} from '../db/schema';
import {
  type Channel,
  NEXT_STATUS,
  ORDER_STATUS_LABEL,
  type OrderStatus,
  type PaymentMethod,
  type ShopSettings,
  type Wallet,
  shippingFee,
  vnDay,
} from '../domain';
import { isShade } from '../shades';
import { modelById } from '../yarn3d/models';
import { transact } from '../db/write';
import { UserError } from './errors';

export interface Line {
  productId: string;
  variantId?: string | null;
  custom?: CustomSpec | null;
  qty: number;
}
export interface PricedLine extends Line {
  slug: string;
  name: string;
  variantName: string;
  image: string | null;
  model: string | null;
  ground: string;
  unitPrice: number;
  unitCost: number;
  /** Số tối đa mua được; hàng đặt riêng không giới hạn theo kho. */
  max: number;
  problem: string | null;
}

export const MAX_QTY = 20;

/** Định giá giỏ hàng từ dữ liệu trong kho. Không bao giờ tin giá trình duyệt gửi lên. */
export async function priceLines(db: Db | Tx, lines: Line[]): Promise<PricedLine[]> {
  if (!lines.length) return [];
  const ids = [...new Set(lines.map((l) => l.productId))];
  const ps = await db.select().from(products).where(inArray(products.id, ids));
  const vs = await db.select().from(variants).where(inArray(variants.productId, ids));
  const pById = new Map(ps.map((p) => [p.id, p]));
  const vById = new Map(vs.map((v) => [v.id, v]));

  return lines.flatMap((l) => {
    const p = pById.get(l.productId);
    if (!p) return [];
    const qty = Math.max(1, Math.min(MAX_QTY, Math.trunc(l.qty)));
    const hidden = p.status !== 'hien' ? 'Món này shop tạm ngưng bán.' : null;
    const base = {
      productId: p.id,
      slug: p.slug,
      name: p.name,
      model: p.model,
      ground: p.ground,
      unitCost: p.cost,
      qty,
    };
    if (l.custom) {
      const parts = modelById(p.model)?.parts.length ?? 0;
      const colors = l.custom.colors.slice(0, parts);
      const bad = !p.allowCustom || colors.length !== parts || !colors.every(isShade);
      const first = vs.find((v) => v.productId === p.id);
      return {
        ...base,
        variantId: null,
        custom: { colors, tag: l.custom.tag?.trim().slice(0, 12) || undefined },
        variantName: 'Màu tự phối',
        image: first?.image ?? null,
        unitPrice: p.price + p.customFee,
        max: MAX_QTY,
        problem: hidden ?? (bad ? 'Món này không còn nhận phối màu riêng.' : null),
      };
    }
    const v = vById.get(l.variantId ?? '');
    if (!v || v.productId !== p.id) return [];
    return {
      ...base,
      variantId: v.id,
      custom: null,
      variantName: v.name,
      image: v.image,
      unitPrice: p.price,
      max: Math.min(MAX_QTY, v.stock),
      problem:
        hidden ??
        (v.stock === 0
          ? 'Màu này vừa hết hàng.'
          : qty > v.stock
            ? `Chỉ còn ${v.stock} cái, bạn giảm số lượng giúp shop.`
            : null),
    };
  });
}

export interface NewOrder {
  requestId: string;
  lines: Line[];
  channel: Channel;
  customerName: string;
  phone: string;
  address: string;
  province: string;
  note: string;
  paymentMethod: PaymentMethod;
  discount?: number;
  /** Đơn tạo trong quản lý có thể tự nhập phí giao. */
  shippingFee?: number;
}

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const newCode = () =>
  `MC${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

export async function createOrder(db: Db, input: NewOrder, shop: ShopSettings) {
  return transact(db, async (tx) => {
    const dup = await tx
      .select({ code: orders.code, token: orders.token })
      .from(orders)
      .where(eq(orders.requestId, input.requestId));
    if (dup[0]) return dup[0];

    const lines = await priceLines(tx, input.lines);
    if (!lines.length || lines.length !== input.lines.length)
      throw new UserError('Giỏ hàng có món không còn bán. Bạn xem lại giỏ giúp shop.', 'cart');
    const bad = lines.find((l) => l.problem);
    if (bad) throw new UserError(`${bad.name}, ${bad.variantName}: ${bad.problem}`, 'cart');

    const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
    const discount = Math.min(subtotal, Math.max(0, input.discount ?? 0));
    const fee = input.shippingFee ?? shippingFee(shop, input.province, subtotal);
    const [order] = await tx
      .insert(orders)
      .values({
        code: newCode(),
        token: randomBytes(16).toString('base64url'),
        requestId: input.requestId,
        channel: input.channel,
        customerName: input.customerName,
        phone: input.phone,
        address: input.address,
        province: input.province,
        note: input.note,
        paymentMethod: input.paymentMethod,
        subtotal,
        discount,
        shippingFee: fee,
        total: subtotal - discount + fee,
      })
      .returning();

    for (const l of lines)
      if (l.variantId) {
        // Trừ kho có điều kiện: hai khách tranh cái cuối cùng thì chỉ một đơn qua.
        const took = await tx
          .update(variants)
          .set({ stock: sql`${variants.stock} - ${l.qty}` })
          .where(and(eq(variants.id, l.variantId), gte(variants.stock, l.qty)))
          .returning({ id: variants.id });
        if (!took.length)
          throw new UserError(
            `${l.name}, ${l.variantName} vừa hết hàng. Bạn chọn màu khác nhé.`,
            'cart',
          );
      }
    await tx.insert(orderItems).values(
      lines.map((l) => ({
        orderId: order.id,
        productId: l.productId,
        variantId: l.variantId ?? null,
        name: l.name,
        variantName: l.variantName,
        image: l.image,
        model: l.model,
        custom: l.custom ?? null,
        unitPrice: l.unitPrice,
        unitCost: l.unitCost,
        qty: l.qty,
      })),
    );
    await tx.insert(orderEvents).values({ orderId: order.id, label: 'Đã nhận đơn' });
    return { code: order.code, token: order.token };
  });
}

async function load(tx: Tx, id: string) {
  const [o] = await tx.select().from(orders).where(eq(orders.id, id));
  if (!o) throw new UserError('Không tìm thấy đơn này.');
  return o;
}

/** Ghi nhận khách đã trả tiền, đồng thời ghi một dòng thu vào sổ. */
export async function markPaid(db: Db, id: string, wallet: Wallet) {
  return transact(db, (tx) => pay(tx, id, wallet));
}
async function pay(tx: Tx, id: string, wallet: Wallet) {
  const o = await load(tx, id);
  if (o.status === 'huy') throw new UserError('Đơn đã huỷ, không thể ghi nhận tiền.');
  if (o.paidAt) return;
  const paidAt = new Date();
  const set = await tx
    .update(orders)
    .set({ paidAt, updatedAt: paidAt })
    .where(and(eq(orders.id, id), isNull(orders.paidAt)))
    .returning({ id: orders.id });
  if (!set.length) return;
  if (o.total > 0)
    await tx.insert(ledger).values({
      kind: 'thu',
      category: 'ban_hang',
      amount: o.total,
      wallet,
      day: vnDay(paidAt),
      note: `Đơn ${o.code}, ${o.customerName}`,
      source: 'don_hang',
      orderId: o.id,
    });
  await tx.insert(orderEvents).values({ orderId: id, label: 'Đã nhận tiền' });
}

export async function setStatus(
  db: Db,
  id: string,
  to: OrderStatus,
  o: { trackingCode?: string; wallet?: Wallet } = {},
) {
  return transact(db, async (tx) => {
    const cur = await load(tx, id);
    if (cur.status === to) return;
    if (!NEXT_STATUS[cur.status].includes(to))
      throw new UserError(
        `Đơn đang ở bước "${ORDER_STATUS_LABEL[cur.status]}", không chuyển sang "${ORDER_STATUS_LABEL[to]}" được.`,
      );
    // Giao xong đơn thu hộ tức là đã cầm tiền.
    if (to === 'hoan_tat' && !cur.paidAt) await pay(tx, id, o.wallet ?? 'tien_mat');

    await tx
      .update(orders)
      .set({
        status: to,
        updatedAt: new Date(),
        ...(o.trackingCode ? { trackingCode: o.trackingCode } : {}),
      })
      .where(eq(orders.id, id));

    if (to === 'huy') {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      for (const i of items)
        if (i.variantId)
          await tx
            .update(variants)
            .set({ stock: sql`${variants.stock} + ${i.qty}` })
            .where(eq(variants.id, i.variantId));
      if (cur.paidAt && cur.total > 0) {
        // Đã thu thì không xoá dấu vết: ghi thêm một dòng chi hoàn tiền từ đúng quỹ đã nhận.
        const [income] = await tx
          .select()
          .from(ledger)
          .where(and(eq(ledger.orderId, id), eq(ledger.source, 'don_hang')));
        await tx.insert(ledger).values({
          kind: 'chi',
          category: 'hoan_tien',
          amount: cur.total,
          wallet: income?.wallet ?? 'tien_mat',
          day: vnDay(),
          note: `Hoàn tiền đơn ${cur.code}, ${cur.customerName}`,
          source: 'hoan_tien',
          orderId: id,
        });
      }
    }
    await tx.insert(orderEvents).values({ orderId: id, label: ORDER_STATUS_LABEL[to] });
  });
}
