'use server';
import { and, eq, notInArray } from 'drizzle-orm';
import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, t } from '../db';
import { transact, write } from '../db/write';
import {
  CATEGORIES,
  CHANNELS,
  DEFAULT_SETTINGS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PRODUCT_STATUSES,
  PROVINCES,
  REVIEW_STATUSES,
  WALLETS,
  normalizePhone,
  slugify,
} from '../domain';
import { UserError } from '../services/errors';
import { addEntry, editEntry, removeEntry } from '../services/ledger';
import { consume, receive } from '../services/materials';
import { createOrder, markPaid, setStatus } from '../services/orders';
import { allow, reset } from '../services/rate-limit';
import { isShade } from '../shades';
import { BANKS } from '../vietqr';
import { modelById } from '../yarn3d/models';
import { type Result, formObject, intField, moneyField, run, textField } from './action';
import { adminReady, clientIp, closeSession, openSession, passwordOk, requireAdmin } from './auth';
import { getSettings } from './catalog';
import { saveImage } from './media';

/**
 * Làm mới mọi màn hình quản lý. Không dùng refresh() của next/cache: trên bản 16.2 trình duyệt
 * thỉnh thoảng bỏ qua dữ liệu mới dù máy chủ đã trả về, nên nút bấm đứng yên ở trạng thái cũ.
 */
const refresh = () => revalidatePath('/quan-ly', 'layout');

/** Mọi hành động quản lý: kiểm tra quyền trước, rồi mới chạy. */
async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  await requireAdmin();
  return run(fn);
}
const wallet = z.enum(WALLETS, { error: 'Bạn chọn quỹ tiền.' });
const day = z.iso.date({ error: 'Ngày chưa đúng.' });

// ---------- Phiên đăng nhập ----------

export async function login(_: Result | null, form: FormData): Promise<Result> {
  const r = await run(async () => {
    if (!adminReady())
      throw new UserError(
        'Máy chủ chưa đặt ADMIN_PASSWORD (từ 8 ký tự) và SESSION_SECRET (từ 32 ký tự).',
      );
    const ip = await clientIp();
    const ok = (await allow(db, `vao:${ip}`, 8, 9e5)) && (await allow(db, 'vao:tat-ca', 60, 9e5));
    if (!ok) throw new UserError('Sai quá nhiều lần. Chờ 15 phút rồi thử lại.');
    if (!passwordOk(String(form.get('password') ?? '')))
      throw new UserError('Mật khẩu chưa đúng.', 'password');
    await reset(db, `vao:${ip}`);
    await openSession();
  });
  if (!r.ok) return r;
  redirect('/quan-ly');
}
export async function logout() {
  await closeSession();
  redirect('/quan-ly/dang-nhap');
}

// ---------- Đơn hàng ----------

export async function changeStatus(
  id: string,
  to: string,
  extra: { trackingCode?: string; wallet?: string } = {},
) {
  return guard(async () => {
    const status = z.enum(ORDER_STATUSES).parse(to);
    await setStatus(db, id, status, {
      trackingCode: textField('Mã vận đơn', 60).parse(extra.trackingCode ?? ''),
      wallet: extra.wallet ? wallet.parse(extra.wallet) : undefined,
    });
    if (status === 'huy') updateTag('catalog');
    refresh();
  });
}
export async function payOrder(id: string, to: string) {
  return guard(async () => {
    await markPaid(db, id, wallet.parse(to));
    refresh();
  });
}

const manualSchema = z.object({
  requestId: z.uuid(),
  lines: z.string().transform((s) =>
    z
      .array(
        z.object({
          productId: z.string(),
          variantId: z.string(),
          qty: z.number().int().min(1).max(20),
        }),
      )
      .min(1, 'Bạn chọn ít nhất một món.')
      .parse(JSON.parse(s)),
  ),
  channel: z.enum(CHANNELS),
  customerName: textField('tên khách', 80),
  phone: z.string().trim(),
  address: textField('Địa chỉ', 240),
  province: z.string().max(40),
  note: textField('Ghi chú', 500),
  paymentMethod: z.enum(PAYMENT_METHODS),
  discount: moneyField('Tiền giảm'),
  shippingFee: moneyField('Phí giao'),
  paid: z.string().optional(),
});
export async function createManualOrder(_: Result | null, form: FormData): Promise<Result> {
  const r = await guard(async () => {
    const i = manualSchema.parse(formObject(form));
    const phone = i.phone ? normalizePhone(i.phone) : '';
    if (phone === null) throw new UserError('Số điện thoại chưa đúng.', 'phone');
    if (i.province && !PROVINCES.includes(i.province))
      throw new UserError('Tỉnh thành chưa đúng.', 'province');
    const { code } = await createOrder(
      db,
      { ...i, phone, customerName: i.customerName || 'Khách lẻ' },
      await getSettings(),
    );
    const [o] = await db.select({ id: t.orders.id }).from(t.orders).where(eq(t.orders.code, code));
    if (i.paid)
      await markPaid(db, o.id, i.paymentMethod === 'chuyen_khoan' ? 'ngan_hang' : 'tien_mat');
    return o.id;
  });
  if (!r.ok) return r;
  updateTag('catalog');
  redirect(`/quan-ly/don/${r.data}`);
}

// ---------- Thu chi ----------

const entrySchema = z.object({
  id: z.string().optional(),
  category: z
    .string({ error: 'Bạn chọn khoản thu hoặc chi.' })
    .min(1, 'Bạn chọn khoản thu hoặc chi.'),
  amount: moneyField('Số tiền', 1),
  wallet,
  day,
  note: textField('Ghi chú', 200),
});
export async function saveEntry(_: Result<string> | null, form: FormData): Promise<Result<string>> {
  return guard(async () => {
    const { id, ...e } = entrySchema.parse(formObject(form));
    if (id) await editEntry(db, id, e);
    else await addEntry(db, e);
    refresh();
    return crypto.randomUUID();
  });
}
export async function deleteEntry(id: string) {
  return guard(async () => {
    const r = await removeEntry(db, id);
    refresh();
    return {
      category: r.category,
      amount: String(r.amount),
      wallet: r.wallet,
      day: r.day,
      note: r.note,
    };
  });
}

// ---------- Sản phẩm ----------

const hex = z.string().refine(isShade, { error: 'Màu phải nằm trong bảng 24 màu len.' });
const imagePath = z
  .string()
  .regex(/^\/(anh|san-pham)\/[\w-]+(\.webp)?$/, 'Ảnh chưa hợp lệ.')
  .nullable();
const productSchema = z.object({
  id: z.string().nullable(),
  name: textField('tên món', 80, 2),
  slug: z.string().trim().max(80),
  category: z.enum(CATEGORIES),
  summary: textField('một câu giới thiệu', 160, 5),
  description: textField('Mô tả', 3000),
  material: textField('Chất liệu', 200),
  care: textField('Cách giặt', 300),
  heightMm: intField('Chiều cao', 0, 5000),
  widthMm: intField('Chiều rộng', 0, 5000),
  price: moneyField('Giá bán', 1000),
  compareAt: moneyField('Giá gạch'),
  cost: moneyField('Giá vốn'),
  model: z.string().max(40).nullable(),
  allowCustom: z.boolean(),
  customFee: moneyField('Phụ phí phối riêng'),
  leadDays: intField('Số ngày móc', 1, 90),
  lowStock: intField('Mức báo sắp hết', 0, 100),
  ground: hex.or(z.literal('#FFC2D4')),
  status: z.enum(PRODUCT_STATUSES),
  rank: intField('Thứ tự', 0, 9999),
  variants: z
    .array(
      z.object({
        id: z.string().nullable(),
        name: textField('tên màu', 60, 1),
        colors: z.array(hex).max(12),
        image: imagePath,
        stock: intField('Tồn kho', 0, 9999),
      }),
    )
    .min(1, 'Cần ít nhất một màu.')
    .max(12, 'Tối đa 12 màu cho một món.'),
});
export async function saveProduct(input: unknown): Promise<Result<string>> {
  return guard(async () => {
    const { id, variants, compareAt, ...p } = productSchema.parse(input);
    const slug = slugify(p.slug || p.name);
    if (!slug) throw new UserError('Đường dẫn chưa đúng.', 'slug');
    if (p.model && !modelById(p.model)) throw new UserError('Mô hình 3D này không có.', 'model');
    const values = {
      ...p,
      slug,
      compareAt: compareAt > p.price ? compareAt : null,
      allowCustom: p.allowCustom && !!p.model,
      updatedAt: new Date(),
    };
    const saved = await transact(db, async (tx) => {
      const [clash] = await tx
        .select({ id: t.products.id })
        .from(t.products)
        .where(eq(t.products.slug, slug));
      if (clash && clash.id !== id)
        throw new UserError(
          'Đã có món khác dùng đường dẫn này. Bạn đổi tên hoặc đường dẫn.',
          'slug',
        );
      const [row] = id
        ? await tx
            .update(t.products)
            .set(values)
            .where(eq(t.products.id, id))
            .returning({ id: t.products.id })
        : await tx.insert(t.products).values(values).returning({ id: t.products.id });
      if (!row) throw new UserError('Món này không còn trong kho.');
      const keep: string[] = [];
      for (const [rank, { id: vid, ...v }] of variants.entries()) {
        const [x] = vid
          ? await tx
              .update(t.variants)
              .set({ ...v, rank })
              .where(and(eq(t.variants.id, vid), eq(t.variants.productId, row.id)))
              .returning({ id: t.variants.id })
          : await tx
              .insert(t.variants)
              .values({ ...v, rank, productId: row.id })
              .returning({ id: t.variants.id });
        if (x) keep.push(x.id);
      }
      await tx
        .delete(t.variants)
        .where(and(eq(t.variants.productId, row.id), notInArray(t.variants.id, keep)));
      return row.id;
    });
    updateTag('catalog');
    refresh();
    return saved;
  });
}
export async function uploadImage(form: FormData): Promise<Result<string>> {
  return guard(async () => {
    const f = form.get('file');
    if (!(f instanceof File) || !f.size) throw new UserError('Bạn chưa chọn ảnh.');
    return saveImage(f);
  });
}

// ---------- Kho len ----------

const materialSchema = z.object({
  id: z.string().optional(),
  name: textField('tên len hoặc phụ liệu', 80, 2),
  unit: textField('đơn vị', 20, 1),
  color: z.string().refine((s) => !s || isShade(s), { error: 'Màu chưa đúng.' }),
  lowStock: intField('Mức báo sắp hết', 0, 9999),
});
export async function saveMaterial(
  _: Result<string> | null,
  form: FormData,
): Promise<Result<string>> {
  return guard(async () => {
    const { id, ...m } = materialSchema.parse(formObject(form));
    const v = { ...m, color: m.color || null };
    await write(db, async () => {
      if (id) await db.update(t.materials).set(v).where(eq(t.materials.id, id));
      else await db.insert(t.materials).values(v);
    });
    refresh();
    return crypto.randomUUID();
  });
}
const moveSchema = z.object({
  materialId: z.string(),
  kind: z.enum(['nhap', 'dung']),
  qty: intField('Số lượng', 1, 9999),
  unitCost: moneyField('Giá nhập'),
  wallet: wallet.optional(),
  note: textField('Ghi chú', 120),
});
export async function moveMaterial(
  _: Result<string> | null,
  form: FormData,
): Promise<Result<string>> {
  return guard(async () => {
    const m = moveSchema.parse(formObject(form));
    if (m.kind === 'nhap') await receive(db, { ...m, wallet: m.wallet ?? 'tien_mat' });
    else await consume(db, m);
    refresh();
    return crypto.randomUUID();
  });
}
export async function archiveMaterial(id: string) {
  return guard(async () => {
    await write(db, () =>
      db.update(t.materials).set({ archived: true }).where(eq(t.materials.id, id)),
    );
    refresh();
  });
}

// ---------- Đánh giá ----------

export async function moderateReview(id: string, status: string, reply?: string) {
  return guard(async () => {
    const s = z.enum(REVIEW_STATUSES).parse(status);
    const r = reply === undefined ? undefined : textField('Câu trả lời', 600).parse(reply);
    await write(db, () =>
      db
        .update(t.reviews)
        .set({ status: s, ...(r === undefined ? {} : { reply: r }) })
        .where(eq(t.reviews.id, id)),
    );
    updateTag('reviews');
    refresh();
  });
}

// ---------- Cài đặt ----------

const settingsSchema = z.object({
  name: textField('tên shop', 40, 1),
  tagline: textField('câu giới thiệu', 80, 1),
  phone: textField('Điện thoại', 20),
  zalo: textField('Zalo', 20),
  facebook: z.union([
    z.literal(''),
    z.url({ protocol: /^https$/, error: 'Link Facebook phải bắt đầu bằng https://' }),
  ]),
  address: textField('Địa chỉ', 200),
  province: z.enum(PROVINCES as [string, ...string[]], { error: 'Bạn chọn tỉnh thành của shop.' }),
  shipLocal: moneyField('Phí giao nội tỉnh'),
  shipFar: moneyField('Phí giao nơi khác'),
  freeShipFrom: moneyField('Mốc miễn phí giao'),
  bankBin: z.union([z.literal(''), z.enum(BANKS.map((b) => b.bin) as [string, ...string[]])]),
  bankAccount: z
    .string()
    .transform((s) => s.replace(/\s/g, ''))
    .pipe(z.string().regex(/^[0-9A-Za-z]{0,19}$/, 'Số tài khoản chưa đúng.')),
  bankHolder: textField('Chủ tài khoản', 60),
  openingCash: moneyField('Tiền mặt đầu kỳ'),
  openingBank: moneyField('Tiền ngân hàng đầu kỳ'),
});
export async function saveSettings(
  _: Result<string> | null,
  form: FormData,
): Promise<Result<string>> {
  return guard(async () => {
    const s = settingsSchema.parse({ ...DEFAULT_SETTINGS, ...formObject(form) });
    if (!!s.bankBin !== !!s.bankAccount)
      throw new UserError(
        'Điền cả ngân hàng lẫn số tài khoản, hoặc bỏ trống cả hai.',
        s.bankBin ? 'bankAccount' : 'bankBin',
      );
    await write(db, () =>
      db
        .insert(t.settings)
        .values({ key: 'shop', value: s })
        .onConflictDoUpdate({ target: t.settings.key, set: { value: s } }),
    );
    updateTag('settings');
    refresh();
    return crypto.randomUUID();
  });
}
