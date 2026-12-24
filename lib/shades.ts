/** Bảng màu len của shop: mã số như trên thẻ màu ngoài tiệm. */
export interface Shade {
  code: string;
  name: string;
  hex: string;
}
export const SHADES: Shade[] = [
  { code: '01', name: 'Trắng sữa', hex: '#FFF6E6' },
  { code: '02', name: 'Kem bơ', hex: '#FFE9B8' },
  { code: '03', name: 'Vàng chanh', hex: '#FFE04A' },
  { code: '04', name: 'Vàng nghệ', hex: '#F7B71D' },
  { code: '05', name: 'Cam cà rốt', hex: '#F47B20' },
  { code: '06', name: 'San hô', hex: '#FF7F6B' },
  { code: '07', name: 'Đỏ ớt', hex: '#E23B3B' },
  { code: '08', name: 'Đỏ rượu', hex: '#8E1B3A' },
  { code: '09', name: 'Hồng cánh sen', hex: '#F0508C' },
  { code: '10', name: 'Hồng phấn', hex: '#FFB1C6' },
  { code: '11', name: 'Tím khoai môn', hex: '#B79AE0' },
  { code: '12', name: 'Tím sim', hex: '#6B3FA0' },
  { code: '13', name: 'Tím than', hex: '#2B2166' },
  { code: '14', name: 'Xanh cô ban', hex: '#2458D3' },
  { code: '15', name: 'Xanh da trời', hex: '#8FCBF2' },
  { code: '16', name: 'Xanh cổ vịt', hex: '#0C7C86' },
  { code: '17', name: 'Xanh bạc hà', hex: '#A8E0C2' },
  { code: '18', name: 'Xanh lá mạ', hex: '#8CC63F' },
  { code: '19', name: 'Xanh lá chuối', hex: '#3E9B5B' },
  { code: '20', name: 'Be lúa mạch', hex: '#E0C08F' },
  { code: '21', name: 'Nâu mật ong', hex: '#C98A4B' },
  { code: '22', name: 'Nâu ca cao', hex: '#6B4226' },
  { code: '23', name: 'Xám khói', hex: '#A9ABB3' },
  { code: '24', name: 'Than chì', hex: '#3B3D45' },
];
const byHex = new Map(SHADES.map((s) => [s.hex, s]));
const byCode = new Map(SHADES.map((s) => [s.code, s]));
export const shadeOf = (hex: string) => byHex.get(hex.toUpperCase());
export const shadeByCode = (code: string) => byCode.get(code);
export const isShade = (hex: string) => byHex.has(hex.toUpperCase());
