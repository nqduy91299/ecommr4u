'use server';
import { and, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { updateTag } from 'next/cache';
import { z } from 'zod';
import { db, t } from '../db';
import { PROVINCES, normalizePhone, shippingFee } from '../domain';
import { UserError } from '../services/errors';
import { MAX_QTY, createOrder, priceLines } from '../services/orders';
import { allow } from '../services/rate-limit';
import { addReview } from '../services/reviews';
import { type Result, formObject, run, textField } from './action';
import { clientIp } from './auth';
import { getSettings } from './catalog';
import { saveImage } from './media';

const HOUR = 36e5;

const lineSchema = z.object({
  productId: z.string().max(64),
  variantId: z.string().max(64).nullable(),
  custom: z
    .object({ colors: z.array(z.string().max(9)).max(12), tag: z.string().max(12).optional() })
    .nullable(),
  qty: z.number().int().min(1).max(MAX_QTY),
});
const linesSchema = z
  .array(lineSchema)
  .max(30, 'Giỏ nhiều món quá, bạn tách làm hai đơn giúp shop.');

export interface Quote {
  lines: { unitPrice: number; problem: string | null }[];
  gone: number[];
  subtotal: number;
  shipping: number | null;
}
/** Báo giá lại cho giỏ hàng theo kho và phí giao hiện tại. */
export async function quoteCart(input: unknown, province: string): Promise<Result<Quote>> {
  return run(async () => {
    const lines = linesSchema.parse(input);
    const shop = await getSettings();
    const each = await Promise.all(lines.map((l) => priceLines(db, [l])));
    const out = each.map((r) =>
      r[0]
        ? { unitPrice: r[0].unitPrice, problem: r[0].problem }
        : { unitPrice: 0, problem: 'Món này không còn bán.' },
    );
    const subtotal = lines.reduce((s, l, i) => s + out[i].unitPrice * l.qty, 0);
    return {
      lines: out,
      gone: each.flatMap((r, i) => (r.length ? [] : i)),
      subtotal,
      shipping: PROVINCES.includes(province) ? shippingFee(shop, province, subtotal) : null,
    };
  });
}

const phoneField = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) ctx.addIssue({ code: 'custom', message: 'Số điện thoại chưa đúng, ví dụ 0901 234 567.' });
  return p ?? '';
});
const orderSchema = z.object({
  requestId: z.uuid(),
  lines: z.string().transform((s, ctx) => {
    try {
      return linesSchema.parse(JSON.parse(s));
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Giỏ hàng bị lỗi, bạn tải lại trang giúp shop.' });
      return [];
    }
  }),
  customerName: textField('tên người nhận', 80, 2),
  phone: phoneField,
  province: z.enum(PROVINCES as [string, ...string[]], { error: 'Bạn chọn tỉnh thành nhận hàng.' }),
  address: textField('số nhà, đường, phường xã', 240, 6),
  note: textField('Ghi chú', 500),
  paymentMethod: z.enum(['cod', 'chuyen_khoan'], { error: 'Bạn chọn cách trả tiền.' }),
});

export async function placeOrder(_: Result | null, form: FormData): Promise<Result> {
  const r = await run(async () => {
    const input = orderSchema.parse(formObject(form));
    if (!input.lines.length) throw new UserError('Giỏ hàng đang trống.', 'cart');
    if (!(await allow(db, `dat:${await clientIp()}`, 12, HOUR)))
      throw new UserError(
        'Bạn vừa đặt khá nhiều đơn liền nhau. Chờ một lúc hoặc gọi thẳng cho shop nhé.',
      );
    const shop = await getSettings();
    if (input.paymentMethod === 'chuyen_khoan' && !(shop.bankBin && shop.bankAccount))
      throw new UserError(
        'Shop chưa nhận chuyển khoản, bạn chọn trả khi nhận hàng nhé.',
        'paymentMethod',
      );
    return createOrder(db, { ...input, channel: 'web' }, shop);
  });
  if (!r.ok) return r;
  updateTag('catalog');
  redirect(`/don-hang/${r.data.code}?k=${r.data.token}&moi=1`);
}

const lookupSchema = z.object({
  code: textField('mã đơn', 12, 4).transform((s) => s.toUpperCase().replace(/\s/g, '')),
  phone: phoneField,
});
export async function lookupOrder(_: Result | null, form: FormData): Promise<Result> {
  const r = await run(async () => {
    const { code, phone } = lookupSchema.parse(formObject(form));
    if (!(await allow(db, `tra:${await clientIp()}`, 15, HOUR / 4)))
      throw new UserError('Bạn thử hơi nhiều lần. Chờ 15 phút rồi thử lại nhé.');
    const [o] = await db
      .select({ code: t.orders.code, token: t.orders.token })
      .from(t.orders)
      .where(and(eq(t.orders.code, code), eq(t.orders.phone, phone)));
    if (!o) throw new UserError('Không có đơn nào khớp mã và số điện thoại này.', 'code');
    return o;
  });
  if (!r.ok) return r;
  redirect(`/don-hang/${r.data.code}?k=${r.data.token}`);
}

const reviewSchema = z.object({
  code: textField('mã đơn', 12, 4),
  phone: phoneField,
  productId: z.string({ error: 'Bạn chọn món đã mua.' }).min(1, 'Bạn chọn món đã mua.'),
  name: textField('tên của bạn', 40, 2),
  rating: z.coerce.number({ error: 'Bạn chọn số sao.' }).int().min(1, 'Bạn chọn số sao.').max(5),
  body: textField('vài dòng cảm nhận', 1200, 8),
});
export async function submitReview(_: Result | null, form: FormData): Promise<Result> {
  return run(async () => {
    const input = reviewSchema.parse(formObject(form));
    if (!(await allow(db, `ke:${await clientIp()}`, 10, HOUR)))
      throw new UserError('Bạn gửi hơi nhiều lần. Chờ một lúc rồi thử lại nhé.');
    const file = form.get('photo');
    // Kiểm tra đơn trước khi lưu ảnh, để người lạ không dùng form này làm kho ảnh.
    const [own] = await db
      .select({ id: t.orders.id })
      .from(t.orders)
      .where(and(eq(t.orders.code, input.code.toUpperCase()), eq(t.orders.phone, input.phone)));
    const photo = own && file instanceof File && file.size ? await saveImage(file) : null;
    await addReview(db, { ...input, photo });
    return undefined;
  });
}
