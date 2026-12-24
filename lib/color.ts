import { hexToLinear } from './yarn3d/math';

const lum = (hex: string) => {
  const [r, g, b] = hexToLinear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const INK = lum('#231a55');
/** Chọn chữ tím than hay trắng, bên nào tương phản hơn trên nền này. */
export function inkOn(hex: string): '#231a55' | '#ffffff' {
  const l = lum(hex);
  return (l + 0.05) / (INK + 0.05) >= 1.05 / (l + 0.05) ? '#231a55' : '#ffffff';
}
