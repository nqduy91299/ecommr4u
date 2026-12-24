import { and, asc, eq, gte, sql } from 'drizzle-orm';
import type { Db } from '../db/client';
import { ledger, materialMoves, materials } from '../db/schema';
import { type Wallet, vnDay } from '../domain';
import { transact } from '../db/write';
import { UserError } from './errors';

export const listMaterials = (db: Db) =>
  db.select().from(materials).where(eq(materials.archived, false)).orderBy(asc(materials.name));

/** Nhập len: tăng tồn kho và ghi một dòng chi trong cùng một giao dịch. */
export async function receive(
  db: Db,
  i: { materialId: string; qty: number; unitCost: number; wallet: Wallet; note: string },
) {
  if (!Number.isSafeInteger(i.qty) || i.qty <= 0)
    throw new UserError('Số lượng nhập phải lớn hơn 0.', 'qty');
  if (!Number.isSafeInteger(i.unitCost) || i.unitCost < 0)
    throw new UserError('Giá nhập chưa đúng.', 'unitCost');
  return transact(db, async (tx) => {
    const [m] = await tx
      .update(materials)
      .set({ stock: sql`${materials.stock} + ${i.qty}`, lastCost: i.unitCost })
      .where(eq(materials.id, i.materialId))
      .returning();
    if (!m) throw new UserError('Không tìm thấy loại len này.');
    const [mv] = await tx
      .insert(materialMoves)
      .values({
        materialId: m.id,
        delta: i.qty,
        unitCost: i.unitCost,
        reason: 'nhap',
        note: i.note,
      })
      .returning();
    const amount = i.qty * i.unitCost;
    if (amount > 0)
      await tx.insert(ledger).values({
        kind: 'chi',
        category: 'nguyen_lieu',
        amount,
        wallet: i.wallet,
        day: vnDay(),
        note: `Nhập ${i.qty} ${m.unit} ${m.name}${i.note ? `, ${i.note}` : ''}`,
        source: 'nhap_kho',
        moveId: mv.id,
      });
    return m;
  });
}

export async function consume(db: Db, i: { materialId: string; qty: number; note: string }) {
  if (!Number.isSafeInteger(i.qty) || i.qty <= 0)
    throw new UserError('Số lượng dùng phải lớn hơn 0.', 'qty');
  return transact(db, async (tx) => {
    const [m] = await tx
      .update(materials)
      .set({ stock: sql`${materials.stock} - ${i.qty}` })
      .where(and(eq(materials.id, i.materialId), gte(materials.stock, i.qty)))
      .returning();
    if (!m) throw new UserError('Trong kho không đủ số lượng này.', 'qty');
    await tx.insert(materialMoves).values({
      materialId: m.id,
      delta: -i.qty,
      unitCost: m.lastCost,
      reason: 'dung',
      note: i.note,
    });
    return m;
  });
}
