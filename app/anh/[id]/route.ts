import { eq } from 'drizzle-orm';
import { db, t } from '@/lib/db';

/** Ảnh tải lên. Mỗi ảnh có mã riêng và không bao giờ đổi nội dung nên cho lưu đệm vĩnh viễn. */
export async function GET(_: Request, { params }: RouteContext<'/anh/[id]'>) {
  const { id } = await params;
  const [m] = await db.select().from(t.media).where(eq(t.media.id, id));
  if (!m) return new Response('Không có ảnh này', { status: 404 });
  return new Response(new Uint8Array(m.bytes), {
    headers: {
      'content-type': m.mime,
      'content-length': String(m.size),
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    },
  });
}
