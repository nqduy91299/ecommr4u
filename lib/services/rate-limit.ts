import { eq, lt, sql } from 'drizzle-orm';
import type { Db } from '../db/client';
import { hits } from '../db/schema';
import { write } from '../db/write';

/** Cửa sổ cố định, đếm trong CSDL nên đúng cả khi chạy nhiều máy. Trả true nếu còn được phép. */
export async function allow(db: Db, bucket: string, max: number, windowMs: number) {
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  return write(db, async () => {
    const [r] = await db
      .insert(hits)
      .values({ bucket, windowStart })
      .onConflictDoUpdate({
        target: [hits.bucket, hits.windowStart],
        set: { count: sql`${hits.count} + 1` },
      })
      .returning({ count: hits.count });
    if (r.count === 1) await db.delete(hits).where(lt(hits.windowStart, Date.now() - 864e5));
    return r.count <= max;
  });
}
export const reset = (db: Db, bucket: string) =>
  write(db, () => db.delete(hits).where(eq(hits.bucket, bucket)));
