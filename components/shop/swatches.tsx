import { shadeOf } from '@/lib/shades';

/** Dải màu nhỏ của một cách phối. */
export function Swatches({ colors, size = 16 }: { colors: string[]; size?: number }) {
  if (!colors.length) return null;
  return (
    <span
      role="img"
      aria-label={`Màu ${colors.map((c) => shadeOf(c)?.name.toLowerCase() ?? c).join(', ')}`}
      className="inline-flex overflow-hidden rounded-full ring-1 ring-black/15"
    >
      {colors.map((c, i) => (
        <span key={i} style={{ background: c, width: size, height: size }} />
      ))}
    </span>
  );
}
