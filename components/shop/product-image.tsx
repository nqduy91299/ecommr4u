import Image from 'next/image';

/** Ảnh sản phẩm trên nền màu của nó. Không có ảnh thì hiện chữ đầu tên. */
export function ProductImage({
  src,
  alt,
  sizes,
  className = '',
  priority,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src)
    return (
      <span
        aria-hidden
        className={`display grid place-items-center text-6xl opacity-40 ${className}`}
      >
        {alt.slice(0, 1)}
      </span>
    );
  return (
    <Image
      src={src}
      alt={alt}
      width={800}
      height={800}
      sizes={sizes}
      {...(priority
        ? { preload: true, fetchPriority: 'high' as const }
        : { loading: 'lazy' as const })}
      className={`soft-edge object-contain ${className}`}
    />
  );
}
