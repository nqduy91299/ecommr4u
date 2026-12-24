'use client';
/** Thu ảnh ngay trên máy khách: nhẹ đường truyền, và bỏ luôn vị trí chụp nằm trong tệp gốc. */
export async function shrinkImage(file: File | Blob, max = 1400, name = 'anh'): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    // Safari cũ không xuất được WebP thì trả PNG, khi đó dùng JPEG.
    let b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', q));
    if (b?.type !== 'image/webp')
      b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q));
    if (b && b.size < 850 * 1024)
      return new File([b], `${name}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`, { type: b.type });
  }
  throw new Error('Ảnh quá nặng');
}
