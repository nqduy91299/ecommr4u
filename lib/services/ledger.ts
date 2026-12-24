import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import type { Db } from '../db/client';
import { type LedgerEntry, ledger, orderItems, orders } from '../db/schema';
import {
  LEDGER_CATEGORIES,
  type LedgerCategoryId,
  type ShopSettings,
  WALLETS,
  type Wallet,
  ledgerCategory,
} from '../domain';
import { write } from '../db/write';
import { UserError } from './errors';

export interface ManualEntry {
  category: string;
  amount: number;
  wallet: Wallet;
  day: string;
  note: string;
}

const manual = (e: ManualEntry) => {
  const c = LEDGER_CATEGORIES[e.category as LedgerCategoryId];
  if (!c || 'auto' in c)
    throw new UserError('Chọn một khoản thu hoặc chi trong danh sách.', 'category');
  if (!Number.isSafeInteger(e.amount) || e.amount <= 0)
    throw new UserError('Số tiền phải lớn hơn 0.', 'amount');
  return { ...e, kind: c.kind };
};

export async function addEntry(db: Db, e: ManualEntry) {
  const v = manual(e);
  const [row] = await write(db, () =>
    db
      .insert(ledger)
      .values({ ...v, source: 'tay' })
      .returning(),
  );
  return row;
}
export async function editEntry(db: Db, id: string, e: ManualEntry) {
  const v = manual(e);
  const r = await write(db, () =>
    db
      .update(ledger)
      .set(v)
      .where(and(eq(ledger.id, id), eq(ledger.source, 'tay')))
      .returning({ id: ledger.id }),
  );
  if (!r.length)
    throw new UserError('Dòng này do hệ thống ghi từ đơn hàng hoặc nhập kho nên không sửa được.');
}
export async function removeEntry(db: Db, id: string) {
  const r = await write(db, () =>
    db
      .delete(ledger)
      .where(and(eq(ledger.id, id), eq(ledger.source, 'tay')))
      .returning(),
  );
  if (!r.length)
    throw new UserError('Dòng này do hệ thống ghi từ đơn hàng hoặc nhập kho nên không xoá được.');
  return r[0];
}

export const entriesBetween = (db: Db, from: string, to: string) =>
  db
    .select()
    .from(ledger)
    .where(and(gte(ledger.day, from), lte(ledger.day, to)))
    .orderBy(desc(ledger.day), desc(ledger.createdAt));

export interface Summary {
  income: number;
  expense: number;
  /** Thu trừ chi, không tính góp vốn và rút vốn. */
  profit: number;
  capitalIn: number;
  capitalOut: number;
  byCategory: { category: string; kind: 'thu' | 'chi'; amount: number }[];
  byDay: { day: string; income: number; expense: number }[];
}

/** Gộp sổ thành báo cáo. Hàm thuần nên kiểm thử được không cần CSDL. */
export function summarize(
  rows: Pick<LedgerEntry, 'kind' | 'category' | 'amount' | 'day'>[],
  from: string,
  to: string,
): Summary {
  const s: Summary = {
    income: 0,
    expense: 0,
    profit: 0,
    capitalIn: 0,
    capitalOut: 0,
    byCategory: [],
    byDay: [],
  };
  const cats = new Map<string, Summary['byCategory'][number]>();
  const days = new Map(eachDay(from, to).map((day) => [day, { day, income: 0, expense: 0 }]));
  for (const r of rows) {
    if (ledgerCategory(r.category).capital) {
      if (r.kind === 'thu') s.capitalIn += r.amount;
      else s.capitalOut += r.amount;
      continue;
    }
    const key = r.kind === 'thu' ? 'income' : 'expense';
    s[key] += r.amount;
    const d = days.get(r.day);
    if (d) d[key] += r.amount;
    const c = cats.get(r.category) ?? { category: r.category, kind: r.kind, amount: 0 };
    c.amount += r.amount;
    cats.set(r.category, c);
  }
  s.profit = s.income - s.expense;
  s.byCategory = [...cats.values()].sort((a, b) => b.amount - a.amount);
  s.byDay = [...days.values()];
  return s;
}

export function eachDay(from: string, to: string) {
  const out: string[] = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= end && out.length < 800; t += 864e5)
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** Số dư từng quỹ = số dư đầu + tổng thu − tổng chi từ trước tới nay. */
export async function balances(db: Db, shop: ShopSettings): Promise<Record<Wallet, number>> {
  const rows = await db
    .select({
      wallet: ledger.wallet,
      net: sql<number>`sum(case when ${ledger.kind} = 'thu' then ${ledger.amount} else -${ledger.amount} end)`,
    })
    .from(ledger)
    .groupBy(ledger.wallet);
  const net = new Map(rows.map((r) => [r.wallet, Number(r.net)]));
  const open = { tien_mat: shop.openingCash, ngan_hang: shop.openingBank };
  return Object.fromEntries(WALLETS.map((w) => [w, open[w] + (net.get(w) ?? 0)])) as Record<
    Wallet,
    number
  >;
}

/** Lãi gộp theo món, tính trên đơn đã thu tiền và chưa huỷ. */
export async function productMargins(db: Db, from: number, to: number) {
  return db
    .select({
      name: orderItems.name,
      qty: sql<number>`sum(${orderItems.qty})`.mapWith(Number),
      revenue: sql<number>`sum(${orderItems.qty} * ${orderItems.unitPrice})`.mapWith(Number),
      cost: sql<number>`sum(${orderItems.qty} * ${orderItems.unitCost})`.mapWith(Number),
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        gte(orders.paidAt, new Date(from)),
        lte(orders.paidAt, new Date(to)),
        sql`${orders.status} <> 'huy'`,
      ),
    )
    .groupBy(orderItems.name)
    .orderBy(sql`3 desc`)
    .limit(20);
}

const cell = (v: string | number) => {
  // Chặn công thức khi mở bằng Excel.
  const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export function toCsv(head: string[], rows: (string | number)[][]) {
  return '\ufeff' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
