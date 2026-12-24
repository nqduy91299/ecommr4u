/**
 * pnpm db:prepare   tạo .env.local nếu chưa có, cập nhật bảng, nạp danh mục khởi đầu một lần
 * pnpm db:demo      thêm đơn hàng, thu chi, kho len MẪU để xem thử trang quản lý
 * pnpm db:reset     xoá tệp dữ liệu cục bộ rồi làm lại từ đầu
 */
import { randomBytes } from 'node:crypto';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { type Db, connect, databaseUrl } from '../lib/db/client';
import * as t from '../lib/db/schema';
import {
  DEFAULT_SETTINGS,
  type LedgerCategoryId,
  type OrderStatus,
  type Wallet,
  vnDay,
} from '../lib/domain';
import { addEntry } from '../lib/services/ledger';
import { consume, receive } from '../lib/services/materials';
import { createOrder, markPaid, setStatus } from '../lib/services/orders';
import { addReview } from '../lib/services/reviews';
import { shadeOf } from '../lib/shades';
import { CARE, CATALOG, posterPath } from './catalog';

const cmd = process.argv[2] ?? 'prepare';
const hosted = !!(process.env.VERCEL || process.env.CI);

if (!existsSync('.env.local') && !hosted && !process.env.ADMIN_PASSWORD) {
  const password = randomBytes(9).toString('base64url');
  writeFileSync(
    '.env.local',
    `ADMIN_PASSWORD=${password}\nSESSION_SECRET=${randomBytes(32).toString('base64url')}\n`,
    { mode: 0o600 },
  );
  console.log('Đã tạo .env.local. Mật khẩu vào /quan-ly nằm ở dòng ADMIN_PASSWORD trong tệp đó.');
}
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const url = databaseUrl();
if (cmd === 'reset') {
  if (!url.startsWith('file:'))
    throw new Error('db:reset chỉ xoá dữ liệu cục bộ, không đụng tới Turso.');
  for (const s of ['', '-wal', '-shm']) rmSync(url.slice(5) + s, { force: true });
}
const db = connect(url, process.env.DATABASE_AUTH_TOKEN);
await migrate(db, { migrationsFolder: './drizzle' });
await seedOnce(db);
if (cmd === 'demo') await demo(db);
db.$client.close();

async function seedOnce(db: Db) {
  const [flag] = await db.select().from(t.settings).where(eq(t.settings.key, 'seeded'));
  if (flag) return;
  await db.transaction(async (tx) => {
    for (const [i, p] of CATALOG.entries()) {
      const { variants, ...rest } = p;
      const [row] = await tx
        .insert(t.products)
        .values({ ...rest, care: CARE, allowCustom: true, rank: (i + 1) * 10 })
        .returning({ id: t.products.id });
      await tx.insert(t.variants).values(
        variants.map((v, k) => ({
          ...v,
          productId: row.id,
          image: posterPath(p.slug, k),
          rank: k,
        })),
      );
    }
    await tx.insert(t.settings).values([
      { key: 'shop', value: DEFAULT_SETTINGS },
      { key: 'seeded', value: true },
    ]).onConflictDoNothing(); // prettier-ignore
  });
  console.log(`Đã nạp ${CATALOG.length} món khởi đầu.`);
}

async function demo(db: Db) {
  const [done] = await db.select().from(t.settings).where(eq(t.settings.key, 'demo'));
  if (done) return console.log('Dữ liệu mẫu đã có sẵn. Chạy pnpm db:reset để làm lại.');
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  function pick<T>(a: readonly T[]) {
    return a[Math.floor(rnd() * a.length)];
  }
  const DAY = 864e5;
  const now = Date.now();

  await db.update(t.variants).set({ stock: 400 });
  const vs = await db
    .select({ id: t.variants.id, productId: t.variants.productId, rank: t.products.rank })
    .from(t.variants)
    .innerJoin(t.products, eq(t.products.id, t.variants.productId));

  await addEntry(db, {
    category: 'gop_von',
    amount: 6_000_000,
    wallet: 'ngan_hang',
    day: vnDay(now - 75 * DAY),
    note: 'Vốn ban đầu (mẫu)',
  });

  for (const [name, hex, qty] of [
    ['Cotton sữa trắng', '#FFF6E6', 14],
    ['Cotton sữa nâu mật', '#C98A4B', 9],
    ['Cotton sữa đỏ ớt', '#E23B3B', 2],
    ['Cotton sữa lá chuối', '#3E9B5B', 7],
    ['Cotton sữa hồng phấn', '#FFB1C6', 1],
    ['Cotton sữa cô ban', '#2458D3', 6],
  ] as const) {
    const [m] = await db
      .insert(t.materials)
      .values({ name, unit: 'cuộn', color: hex, lowStock: 3 })
      .returning();
    await receive(db, {
      materialId: m.id,
      qty: qty + 5,
      unitCost: 19000,
      wallet: 'tien_mat',
      note: `mã ${shadeOf(hex)?.code}`,
    });
    await consume(db, { materialId: m.id, qty: 5, note: 'Móc hàng (mẫu)' });
  }
  const [eye] = await db
    .insert(t.materials)
    .values({ name: 'Mắt nhựa 10 mm', unit: 'cặp', lowStock: 20 })
    .returning();
  await receive(db, { materialId: eye.id, qty: 100, unitCost: 800, wallet: 'tien_mat', note: '' });
  // Rải ngày nhập len ra hai tháng cho giống thật.
  const buys = await db.select().from(t.ledger).where(eq(t.ledger.source, 'nhap_kho'));
  for (const [i, b] of buys.entries())
    await db
      .update(t.ledger)
      .set({ day: vnDay(now - (60 - i * 8) * DAY) })
      .where(eq(t.ledger.id, b.id));

  for (let d = 62; d >= 0; d--) {
    const n = Math.floor(rnd() * 2.4 + (62 - d) / 62);
    for (let k = 0; k < n; k++) {
      const at = new Date(now - d * DAY - Math.floor(rnd() * 6) * 36e5);
      const v = pick(vs);
      const bank = rnd() < 0.55;
      const { code } = await createOrder(
        db,
        {
          requestId: crypto.randomUUID(),
          lines: [{ productId: v.productId, variantId: v.id, qty: rnd() < 0.8 ? 1 : 2 }],
          channel: pick(['web', 'web', 'facebook', 'zalo', 'tai_quay']),
          customerName: `Khách mẫu ${100 + Math.floor(rnd() * 800)}`,
          phone: '0900000000',
          address: 'Địa chỉ mẫu',
          province: pick(['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ']),
          note: '',
          paymentMethod: bank ? 'chuyen_khoan' : 'cod',
        },
        DEFAULT_SETTINGS,
      );
      const [o] = await db.select().from(t.orders).where(eq(t.orders.code, code));
      const goal: OrderStatus =
        d > 6
          ? rnd() < 0.06
            ? 'huy'
            : 'hoan_tat'
          : pick(['moi', 'moi', 'xac_nhan', 'dang_moc', 'dang_giao']);
      const wallet: Wallet = bank ? 'ngan_hang' : 'tien_mat';
      if (bank && goal !== 'moi' && goal !== 'huy') await markPaid(db, o.id, wallet);
      const path: OrderStatus[] =
        goal === 'huy'
          ? ['huy']
          : (['xac_nhan', 'dang_moc', 'dang_giao', 'hoan_tat'] as const).slice(
              0,
              ['xac_nhan', 'dang_moc', 'dang_giao', 'hoan_tat'].indexOf(goal) + 1,
            );
      for (const s of path) await setStatus(db, o.id, s, { wallet });
      const paid = new Date(Math.min(now, at.getTime() + (bank ? 36e5 : 3 * DAY)));
      await db.update(t.orders).set({ createdAt: at }).where(eq(t.orders.id, o.id));
      await db.update(t.orderEvents).set({ createdAt: at }).where(eq(t.orderEvents.orderId, o.id));
      const [fresh] = await db.select().from(t.orders).where(eq(t.orders.id, o.id));
      if (fresh.paidAt) {
        await db.update(t.orders).set({ paidAt: paid }).where(eq(t.orders.id, o.id));
        await db
          .update(t.ledger)
          .set({ day: vnDay(paid) })
          .where(eq(t.ledger.orderId, o.id));
      }
    }
  }
  const costs: [LedgerCategoryId, number, number, string][] = [
    ['dong_goi', 180000, 14, 'Hộp giấy, ruy băng (mẫu)'],
    ['van_chuyen', 240000, 7, 'Phí gửi hàng tuần (mẫu)'],
    ['quang_cao', 350000, 20, 'Chạy bài trên Facebook (mẫu)'],
    ['cong_moc', 650000, 15, 'Thuê móc phụ (mẫu)'],
  ];
  for (const [category, amount, every, note] of costs)
    for (let d = 58; d >= 0; d -= every)
      await addEntry(db, {
        category,
        amount: Math.round((amount * (0.8 + rnd() * 0.4)) / 1000) * 1000,
        wallet: pick(['tien_mat', 'ngan_hang']),
        day: vnDay(now - d * DAY),
        note,
      });

  const finished = await db
    .select({ code: t.orders.code, productId: t.orderItems.productId })
    .from(t.orders)
    .innerJoin(t.orderItems, eq(t.orderItems.orderId, t.orders.id))
    .where(eq(t.orders.status, 'hoan_tat'))
    .limit(5);
  for (const [i, f] of finished.entries())
    await addReview(db, {
      code: f.code,
      phone: '0900000000',
      productId: f.productId!,
      name: `Khách mẫu ${i + 1}`,
      rating: 5 - (i % 2),
      body: 'Đây là lời kể mẫu để xem thử giao diện. Chạy pnpm db:reset để xoá sạch.',
      photo: null,
    });
  await db.update(t.variants).set({ stock: 4 });
  await db.insert(t.settings).values({ key: 'demo', value: true });
  console.log('Đã thêm dữ liệu MẪU. Chạy pnpm db:reset để xoá sạch trước khi bán thật.');
}
