import { mkdirSync } from 'node:fs';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema';

export function connect(url: string, authToken?: string) {
  if (url.startsWith('file:./data/')) mkdirSync('./data', { recursive: true });
  // Chờ khoá ngắn thôi: việc chờ là đồng bộ, phần còn lại để lib/db/write.ts thử lại.
  const client = createClient({
    url,
    authToken,
    ...(url.startsWith('file:') ? { timeout: 250 } : {}),
  });
  return drizzle(client, { schema });
}
export type Db = ReturnType<typeof connect>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL)
    throw new Error(
      'Thiếu DATABASE_URL. Vercel không giữ được tệp SQLite, hãy tạo một database Turso rồi đặt DATABASE_URL và DATABASE_AUTH_TOKEN.',
    );
  return url ?? 'file:./data/shop.db';
}
