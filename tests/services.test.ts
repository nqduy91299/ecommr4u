import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { type Db, connect } from '../lib/db/client';
import * as t from '../lib/db/schema';
import {
  DEFAULT_SETTINGS,
  PROVINCES,
  normalizePhone,
  shippingFee,
  slugify,
  vnDay,
} from '../lib/domain';
import {
  addEntry,
  balances,
  editEntry,
  removeEntry,
  summarize,
  toCsv,
} from '../lib/services/ledger';
import { consume, receive } from '../lib/services/materials';
import {
  type NewOrder,
  createOrder,
  markPaid,
  priceLines,
  setStatus,
} from '../lib/services/orders';
import { allow } from '../lib/services/rate-limit';
import { addReview } from '../lib/services/reviews';
import { crc16, vietQr } from '../lib/vietqr';

const dir = mkdtempSync(join(tmpdir(), 'motcuon-'));
let n = 0;
let db: Db;
const P = 'p-gau';
const V = 'v-nau';

beforeEach(async () => {
  db = connect(`file:${join(dir, `${n++}.db`)}`);
  await migrate(db, { migrationsFolder: './drizzle' });
  await db.insert(t.products).values({
    id: P, slug: 'gau', name: 'Gấu', category: 'thu-bong', price: 285000, cost: 90000,
    model: 'gau', allowCustom: true, customFee: 30000,
  }); // prettier-ignore
  await db.insert(t.variants).values({ id: V, productId: P, name: 'Nâu', stock: 3 });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const order = (o: Partial<NewOrder> = {}): NewOrder => ({
  requestId: crypto.randomUUID(),
  lines: [{ productId: P, variantId: V, qty: 1 }],
  channel: 'web',
  customerName: 'Lan',
  phone: '0901234567',
  address: '1 Lê Lợi',
  province: 'Hà Nội',
  note: '',
  paymentMethod: 'cod',
  ...o,
});
const shop = DEFAULT_SETTINGS;
const stock = async () => (await db.select().from(t.variants).where(eq(t.variants.id, V)))[0].stock;
const find = async (code: string) =>
  (await db.select().from(t.orders).where(eq(t.orders.code, code)))[0];

describe('đặt hàng', () => {
  it('tính tiền từ giá trong kho, trừ tồn và ghi giá vốn', async () => {
    const { code } = await createOrder(
      db,
      order({ lines: [{ productId: P, variantId: V, qty: 2 }] }),
      shop,
    );
    const o = await find(code);
    // 570.000 vượt mốc miễn phí giao 500.000
    expect(o).toMatchObject({ subtotal: 570000, shippingFee: 0, total: 570000, status: 'moi' });
    expect(await stock()).toBe(1);
    const [i] = await db.select().from(t.orderItems);
    expect(i).toMatchObject({ unitPrice: 285000, unitCost: 90000, qty: 2 });
  });

  it('bấm đặt hai lần chỉ ra một đơn', async () => {
    const o = order();
    const a = await createOrder(db, o, shop);
    const b = await createOrder(db, o, shop);
    expect(b.code).toBe(a.code);
    expect(await stock()).toBe(2);
  });

  it('nhiều khách tranh hàng cùng lúc thì không bán lố', async () => {
    const r = await Promise.allSettled(
      Array.from({ length: 6 }, () => createOrder(db, order(), shop)),
    );
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(3);
    expect(await stock()).toBe(0);
    expect(await db.select().from(t.orders)).toHaveLength(3);
  });

  it('hàng phối màu riêng cộng phụ phí, không đụng tồn kho, từ chối màu lạ', async () => {
    const colors = ['#C98A4B', '#FFE9B8', '#E23B3B'];
    const { code } = await createOrder(
      db,
      order({ lines: [{ productId: P, custom: { colors, tag: ' Bống ' }, qty: 1 }] }),
      shop,
    );
    expect((await find(code)).subtotal).toBe(315000);
    expect(await stock()).toBe(3);
    const [i] = await db.select().from(t.orderItems);
    expect(i.custom).toEqual({ colors, tag: 'Bống' });
    const [bad] = await priceLines(db, [
      { productId: P, custom: { colors: ['#123456', '#FFE9B8', '#E23B3B'] }, qty: 1 },
    ]);
    expect(bad.problem).toBeTruthy();
  });

  it('không cho đặt món đã ẩn', async () => {
    await db.update(t.products).set({ status: 'an' });
    await expect(createOrder(db, order(), shop)).rejects.toThrow(/ngưng bán/);
  });
});

describe('đơn hàng và sổ thu chi', () => {
  it('ghi thu đúng một lần dù bấm nhiều lần', async () => {
    const { code } = await createOrder(db, order(), shop);
    const { id } = await find(code);
    await Promise.all([markPaid(db, id, 'ngan_hang'), markPaid(db, id, 'ngan_hang')]);
    const rows = await db.select().from(t.ledger);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: 'thu',
      amount: 320000,
      wallet: 'ngan_hang',
      source: 'don_hang',
    });
  });

  it('hoàn tất đơn thu hộ thì tự ghi thu', async () => {
    const { code } = await createOrder(db, order(), shop);
    const { id } = await find(code);
    await setStatus(db, id, 'xac_nhan');
    await setStatus(db, id, 'dang_giao', { trackingCode: 'GHN1' });
    await setStatus(db, id, 'hoan_tat', { wallet: 'tien_mat' });
    expect(await balances(db, shop)).toEqual({ tien_mat: 320000, ngan_hang: 0 });
    await expect(setStatus(db, id, 'huy')).rejects.toThrow();
  });

  it('huỷ đơn đã trả tiền thì trả kho và hoàn tiền từ đúng quỹ', async () => {
    const { code } = await createOrder(db, order(), shop);
    const { id } = await find(code);
    await markPaid(db, id, 'ngan_hang');
    await setStatus(db, id, 'huy');
    expect(await stock()).toBe(3);
    expect(await balances(db, shop)).toEqual({ tien_mat: 0, ngan_hang: 0 });
    const rows = await db.select().from(t.ledger);
    expect(rows.map((r) => r.source).sort()).toEqual(['don_hang', 'hoan_tien']);
  });

  it('không nhảy cóc trạng thái', async () => {
    const { code } = await createOrder(db, order(), shop);
    const { id } = await find(code);
    await expect(setStatus(db, id, 'hoan_tat')).rejects.toThrow(/không chuyển/);
  });

  it('chỉ sửa và xoá được bút toán ghi tay', async () => {
    const e = {
      category: 'dong_goi',
      amount: 50000,
      wallet: 'tien_mat' as const,
      day: '2026-12-01',
      note: 'Hộp',
    };
    const row = await addEntry(db, e);
    await editEntry(db, row.id, { ...e, amount: 60000 });
    const { code } = await createOrder(db, order(), shop);
    await markPaid(db, (await find(code)).id, 'tien_mat');
    const auto = (await db.select().from(t.ledger)).find((r) => r.source === 'don_hang')!;
    await expect(removeEntry(db, auto.id)).rejects.toThrow(/không xoá/);
    await expect(editEntry(db, auto.id, e)).rejects.toThrow(/không sửa/);
    await removeEntry(db, row.id);
    expect(await db.select().from(t.ledger)).toHaveLength(1);
    await expect(addEntry(db, { ...e, amount: 0 })).rejects.toThrow();
    await expect(addEntry(db, { ...e, category: 'hoan_tien' })).rejects.toThrow();
  });

  it('góp vốn và rút vốn không tính vào lãi lỗ', () => {
    const s = summarize(
      [
        { kind: 'thu', category: 'gop_von', amount: 5_000_000, day: '2026-12-01' },
        { kind: 'thu', category: 'ban_hang', amount: 900_000, day: '2026-12-02' },
        { kind: 'chi', category: 'nguyen_lieu', amount: 300_000, day: '2026-12-02' },
        { kind: 'chi', category: 'rut_von', amount: 100_000, day: '2026-12-03' },
      ],
      '2026-12-01',
      '2026-12-03',
    );
    expect(s).toMatchObject({
      income: 900_000,
      expense: 300_000,
      profit: 600_000,
      capitalIn: 5_000_000,
      capitalOut: 100_000,
    });
    expect(s.byDay).toHaveLength(3);
    expect(s.byDay[1]).toEqual({ day: '2026-12-02', income: 900_000, expense: 300_000 });
  });
});

describe('kho len', () => {
  it('nhập len tăng tồn và ghi chi, dùng quá số thì báo lỗi', async () => {
    await db.insert(t.materials).values({ id: 'm', name: 'Cotton nâu' });
    await receive(db, { materialId: 'm', qty: 10, unitCost: 18000, wallet: 'tien_mat', note: '' });
    await consume(db, { materialId: 'm', qty: 4, note: '' });
    await expect(consume(db, { materialId: 'm', qty: 7, note: '' })).rejects.toThrow(/không đủ/);
    const [m] = await db.select().from(t.materials);
    expect(m).toMatchObject({ stock: 6, lastCost: 18000 });
    expect((await balances(db, { ...shop, openingCash: 200000 })).tien_mat).toBe(20000);
  });
});

describe('đánh giá', () => {
  const body = {
    phone: '0901234567',
    productId: P,
    name: 'Lan',
    rating: 5,
    body: 'Mềm lắm',
    photo: null,
  };
  it('chỉ nhận từ đơn đã giao, mỗi món một lần', async () => {
    const { code } = await createOrder(db, order(), shop);
    const { id } = await find(code);
    await expect(addReview(db, { ...body, code })).rejects.toThrow(/chưa giao/);
    await setStatus(db, id, 'xac_nhan');
    await setStatus(db, id, 'dang_giao');
    await setStatus(db, id, 'hoan_tat');
    await expect(addReview(db, { ...body, code, phone: '0909999999' })).rejects.toThrow(
      /Không có đơn/,
    );
    await addReview(db, { ...body, code });
    await expect(addReview(db, { ...body, code })).rejects.toThrow(/rồi/);
    expect((await db.select().from(t.reviews))[0].status).toBe('cho_duyet');
  });
});

describe('tiện ích', () => {
  it('chặn sau khi quá số lần', async () => {
    const r = [];
    for (let i = 0; i < 4; i++) r.push(await allow(db, 'x', 3, 60000));
    expect(r).toEqual([true, true, true, false]);
  });
  it('mã VietQR khớp chuẩn CRC', () => {
    expect(crc16('123456789')).toBe('29B1');
    const q = vietQr({ bin: '970436', account: '0011001234567', amount: 285000, memo: 'MCAB12CD' });
    expect(q).toContain('0006970436');
    expect(q).toContain('5406285000');
    expect(q.slice(-4)).toBe(crc16(q.slice(0, -4)));
  });
  it('số điện thoại, phí giao, slug, ngày Việt Nam', () => {
    expect(normalizePhone('+84 901.234.567')).toBe('0901234567');
    expect(normalizePhone('12345')).toBeNull();
    expect(shippingFee(shop, 'TP. Hồ Chí Minh', 100000)).toBe(20000);
    expect(shippingFee(shop, 'Hà Nội', 100000)).toBe(35000);
    expect(shippingFee(shop, 'Hà Nội', 500000)).toBe(0);
    expect(slugify('Gấu Đỏ Ớt!')).toBe('gau-do-ot');
    expect(vnDay(new Date('2026-12-24T18:00:00Z'))).toBe('2026-12-25');
    expect(new Set(PROVINCES).size).toBe(34);
  });
  it('CSV chặn công thức', () => {
    expect(toCsv(['a'], [['=1+1'], ['x,y']])).toBe('\ufeffa\r\n\'=1+1\r\n"x,y"');
  });
});
