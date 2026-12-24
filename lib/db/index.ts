import 'server-only';
import { type Db, connect, databaseUrl } from './client';

const store = globalThis as unknown as { __db?: Db };

/** Một kết nối cho cả tiến trình; giữ lại qua các lần hot reload. */
export const db: Db = new Proxy({} as Db, {
  get(_, key) {
    store.__db ??= connect(databaseUrl(), process.env.DATABASE_AUTH_TOKEN);
    const v = Reflect.get(store.__db, key, store.__db);
    return typeof v === 'function' ? v.bind(store.__db) : v;
  },
});
export type { Db, Tx } from './client';
export * as t from './schema';
