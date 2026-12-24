import { sql } from 'drizzle-orm';
import {
  blob,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import {
  CATEGORIES,
  CHANNELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PRODUCT_STATUSES,
  REVIEW_STATUSES,
  WALLETS,
} from '../domain';

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const now = (name: string) =>
  integer(name, { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date());

export const products = sqliteTable(
  'products',
  {
    id: id(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    category: text('category', { enum: CATEGORIES }).notNull(),
    summary: text('summary').notNull().default(''),
    description: text('description').notNull().default(''),
    material: text('material').notNull().default(''),
    care: text('care').notNull().default(''),
    /** Kích thước thật, milimét. */
    heightMm: integer('height_mm').notNull().default(0),
    widthMm: integer('width_mm').notNull().default(0),
    /** Tiền luôn là số nguyên đồng. */
    price: integer('price').notNull(),
    compareAt: integer('compare_at'),
    cost: integer('cost').notNull().default(0),
    /** Mã mô hình trong lib/yarn3d/models; null là sản phẩm chỉ có ảnh. */
    model: text('model'),
    allowCustom: integer('allow_custom', { mode: 'boolean' }).notNull().default(false),
    customFee: integer('custom_fee').notNull().default(0),
    leadDays: integer('lead_days').notNull().default(5),
    lowStock: integer('low_stock').notNull().default(2),
    ground: text('ground').notNull().default('#FFC2D4'),
    status: text('status', { enum: PRODUCT_STATUSES }).notNull().default('hien'),
    rank: integer('rank').notNull().default(100),
    createdAt: now('created_at'),
    updatedAt: now('updated_at'),
  },
  (t) => [
    index('products_list_idx').on(t.status, t.rank),
    check('products_price_ck', sql`${t.price} >= 0 and ${t.cost} >= 0 and ${t.customFee} >= 0`),
  ],
);

export const variants = sqliteTable(
  'variants',
  {
    id: id(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** Màu từng chi tiết theo thứ tự của mô hình. */
    colors: text('colors', { mode: 'json' }).$type<string[]>().notNull().default([]),
    image: text('image'),
    stock: integer('stock').notNull().default(0),
    rank: integer('rank').notNull().default(0),
  },
  (t) => [
    index('variants_product_idx').on(t.productId, t.rank),
    check('variants_stock_ck', sql`${t.stock} >= 0`),
  ],
);

export const orders = sqliteTable(
  'orders',
  {
    id: id(),
    code: text('code').notNull().unique(),
    /** Khoá bí mật trong đường dẫn theo dõi đơn. */
    token: text('token').notNull(),
    /** Chống bấm đặt hàng hai lần. */
    requestId: text('request_id').notNull().unique(),
    status: text('status', { enum: ORDER_STATUSES }).notNull().default('moi'),
    channel: text('channel', { enum: CHANNELS }).notNull().default('web'),
    customerName: text('customer_name').notNull(),
    phone: text('phone').notNull(),
    address: text('address').notNull().default(''),
    province: text('province').notNull().default(''),
    note: text('note').notNull().default(''),
    subtotal: integer('subtotal').notNull(),
    shippingFee: integer('shipping_fee').notNull().default(0),
    discount: integer('discount').notNull().default(0),
    total: integer('total').notNull(),
    paymentMethod: text('payment_method', { enum: PAYMENT_METHODS }).notNull(),
    paidAt: integer('paid_at', { mode: 'timestamp_ms' }),
    trackingCode: text('tracking_code').notNull().default(''),
    createdAt: now('created_at'),
    updatedAt: now('updated_at'),
  },
  (t) => [
    index('orders_status_idx').on(t.status, t.createdAt),
    index('orders_created_idx').on(t.createdAt),
    index('orders_phone_idx').on(t.phone),
    check('orders_total_ck', sql`${t.total} >= 0`),
  ],
);

export interface CustomSpec {
  colors: string[];
  tag?: string;
}

export const orderItems = sqliteTable(
  'order_items',
  {
    id: id(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id').references(() => products.id, { onDelete: 'set null' }),
    variantId: text('variant_id').references(() => variants.id, { onDelete: 'set null' }),
    /** Tên, giá, ảnh được chép lại lúc đặt để đơn cũ không đổi khi sửa sản phẩm. */
    name: text('name').notNull(),
    variantName: text('variant_name').notNull(),
    image: text('image'),
    model: text('model'),
    custom: text('custom', { mode: 'json' }).$type<CustomSpec>(),
    unitPrice: integer('unit_price').notNull(),
    unitCost: integer('unit_cost').notNull().default(0),
    qty: integer('qty').notNull(),
  },
  (t) => [
    index('order_items_order_idx').on(t.orderId),
    index('order_items_product_idx').on(t.productId),
    check('order_items_qty_ck', sql`${t.qty} > 0`),
  ],
);

export const orderEvents = sqliteTable(
  'order_events',
  {
    id: id(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    createdAt: now('created_at'),
  },
  (t) => [index('order_events_order_idx').on(t.orderId, t.createdAt)],
);

export const materials = sqliteTable('materials', {
  id: id(),
  name: text('name').notNull(),
  unit: text('unit').notNull().default('cuộn'),
  color: text('color'),
  stock: integer('stock').notNull().default(0),
  lowStock: integer('low_stock').notNull().default(3),
  lastCost: integer('last_cost').notNull().default(0),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: now('created_at'),
});

export const materialMoves = sqliteTable(
  'material_moves',
  {
    id: id(),
    materialId: text('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'cascade' }),
    delta: integer('delta').notNull(),
    unitCost: integer('unit_cost').notNull().default(0),
    reason: text('reason', { enum: ['nhap', 'dung', 'kiem_ke'] }).notNull(),
    note: text('note').notNull().default(''),
    createdAt: now('created_at'),
  },
  (t) => [index('material_moves_idx').on(t.materialId, t.createdAt)],
);

/** Sổ thu chi. Bút toán sinh từ đơn hàng và nhập kho bị khoá, chỉ bút toán tay sửa được. */
export const ledger = sqliteTable(
  'ledger',
  {
    id: id(),
    kind: text('kind', { enum: ['thu', 'chi'] }).notNull(),
    category: text('category').notNull(),
    amount: integer('amount').notNull(),
    wallet: text('wallet', { enum: WALLETS }).notNull(),
    /** Ngày ghi sổ theo giờ Việt Nam, dạng YYYY-MM-DD. */
    day: text('day').notNull(),
    note: text('note').notNull().default(''),
    source: text('source', { enum: ['tay', 'don_hang', 'hoan_tien', 'nhap_kho'] })
      .notNull()
      .default('tay'),
    orderId: text('order_id').references(() => orders.id, { onDelete: 'restrict' }),
    moveId: text('move_id').references(() => materialMoves.id, { onDelete: 'restrict' }),
    createdAt: now('created_at'),
  },
  (t) => [
    index('ledger_day_idx').on(t.day),
    index('ledger_wallet_idx').on(t.wallet, t.kind),
    // Mỗi đơn chỉ được ghi thu một lần và hoàn một lần, dù bấm nút bao nhiêu lần.
    uniqueIndex('ledger_order_once').on(t.orderId, t.source),
    uniqueIndex('ledger_move_once').on(t.moveId),
    check('ledger_amount_ck', sql`${t.amount} > 0`),
  ],
);

export const reviews = sqliteTable(
  'reviews',
  {
    id: id(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    rating: integer('rating').notNull(),
    body: text('body').notNull(),
    photo: text('photo'),
    reply: text('reply').notNull().default(''),
    status: text('status', { enum: REVIEW_STATUSES }).notNull().default('cho_duyet'),
    createdAt: now('created_at'),
  },
  (t) => [
    uniqueIndex('reviews_once').on(t.orderId, t.productId),
    index('reviews_product_idx').on(t.productId, t.status, t.createdAt),
    check('reviews_rating_ck', sql`${t.rating} between 1 and 5`),
  ],
);

/** Ảnh nằm trong CSDL để deploy chỉ cần đúng một dịch vụ. Trình duyệt đã nén trước khi gửi. */
export const media = sqliteTable('media', {
  id: id(),
  mime: text('mime').notNull(),
  bytes: blob('bytes', { mode: 'buffer' }).notNull(),
  size: integer('size').notNull(),
  createdAt: now('created_at'),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull(),
});

export const hits = sqliteTable(
  'hits',
  {
    bucket: text('bucket').notNull(),
    windowStart: integer('window_start').notNull(),
    count: integer('count').notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.bucket, t.windowStart] })],
);

export type Product = typeof products.$inferSelect;
export type Variant = typeof variants.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type LedgerEntry = typeof ledger.$inferSelect;
export type Material = typeof materials.$inferSelect;
export type Review = typeof reviews.$inferSelect;
