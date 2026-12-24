import 'server-only';
import { db, t } from '../db';
import { write } from '../db/write';
import { UserError } from '../services/errors';

const MAX = 900 * 1024;

/** Nhận diện theo byte đầu tệp, không tin phần khai báo của trình duyệt. */
function sniff(b: Buffer) {
  if (
    b.subarray(0, 4).toString('latin1') === 'RIFF' &&
    b.subarray(8, 12).toString('latin1') === 'WEBP'
  )
    return 'image/webp';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  return null;
}
export async function saveImage(file: File) {
  if (file.size > MAX)
    throw new UserError('Ảnh vẫn còn nặng quá, bạn chọn ảnh khác nhỏ hơn.', 'photo');
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime) throw new UserError('Shop chỉ nhận ảnh JPG, PNG hoặc WebP.', 'photo');
  const [r] = await write(db, () =>
    db.insert(t.media).values({ mime, bytes, size: bytes.length }).returning({ id: t.media.id }),
  );
  return `/anh/${r.id}`;
}
