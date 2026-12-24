import type { Db, Tx } from './client';

const queues = new WeakMap<object, Promise<unknown>>();

/**
 * Mọi lượt ghi đi qua đây.
 *
 * SQLite chỉ cho một người ghi, và trình điều khiển tệp cục bộ chờ khoá theo kiểu đồng bộ: nếu hai
 * giao dịch trong cùng tiến trình xen nhau, bên chờ chặn luôn vòng lặp sự kiện khiến bên giữ khoá
 * không chạy tiếp được. Xếp hàng ở đây để chuyện đó không xảy ra. Với Turso qua mạng thì máy chủ
 * tự lo, nên không cần xếp hàng.
 */
export function write<T>(db: Db, run: () => Promise<T>): Promise<T> {
  if (db.$client.protocol !== 'file') return retry(run);
  const key = db.$client;
  const mine = (queues.get(key) ?? Promise.resolve()).then(() => retry(run));
  queues.set(
    key,
    mine.catch(() => {}),
  );
  return mine;
}
export const transact = <T>(db: Db, run: (tx: Tx) => Promise<T>) =>
  write(db, () => db.transaction(run, { behavior: 'immediate' }));

/** Thử lại khi tiến trình khác đang ghi. Lỗi ràng buộc thì không thử lại. */
async function retry<T>(run: () => Promise<T>, tries = 5): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await run();
    } catch (e) {
      const err = e as { code?: string; cause?: { code?: string } };
      const code = err.code ?? err.cause?.code ?? '';
      if (!code.startsWith('SQLITE_BUSY') || i >= tries - 1) throw e;
      await new Promise((r) => setTimeout(r, 30 * 2 ** i + Math.random() * 30));
    }
  }
}
