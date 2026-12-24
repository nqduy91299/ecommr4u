/** Từ vựng chung của shop, dùng được ở cả máy chủ lẫn trình duyệt. */

export const CATEGORIES = ['thu-bong', 'hoa', 'tui-non', 'do-nho'] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = {
  'thu-bong': 'Thú bông',
  hoa: 'Hoa và cây',
  'tui-non': 'Túi và nón',
  'do-nho': 'Đồ nhỏ xinh',
};

export const PRODUCT_STATUSES = ['hien', 'an'] as const;
export const REVIEW_STATUSES = ['cho_duyet', 'hien', 'an'] as const;

export const ORDER_STATUSES = [
  'moi',
  'xac_nhan',
  'dang_moc',
  'dang_giao',
  'hoan_tat',
  'huy',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  moi: 'Mới đặt',
  xac_nhan: 'Đã xác nhận',
  dang_moc: 'Đang móc',
  dang_giao: 'Đang giao',
  hoan_tat: 'Hoàn tất',
  huy: 'Đã huỷ',
};
/** Các bước được phép đi tiếp; đơn đã xong hoặc đã huỷ thì khoá. */
export const NEXT_STATUS: Record<OrderStatus, readonly OrderStatus[]> = {
  moi: ['xac_nhan', 'huy'],
  xac_nhan: ['dang_moc', 'dang_giao', 'huy'],
  dang_moc: ['dang_giao', 'huy'],
  dang_giao: ['hoan_tat', 'huy'],
  hoan_tat: [],
  huy: [],
};
export const STATUS_ACTION: Record<OrderStatus, string> = {
  moi: '',
  xac_nhan: 'Xác nhận đơn',
  dang_moc: 'Bắt đầu móc',
  dang_giao: 'Giao cho vận chuyển',
  hoan_tat: 'Hoàn tất đơn',
  huy: 'Huỷ đơn',
};

export const CHANNELS = ['web', 'tai_quay', 'facebook', 'zalo', 'khac'] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABEL: Record<Channel, string> = {
  web: 'Website',
  tai_quay: 'Tại quầy',
  facebook: 'Facebook',
  zalo: 'Zalo',
  khac: 'Kênh khác',
};

export const PAYMENT_METHODS = ['cod', 'chuyen_khoan', 'tien_mat'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cod: 'Trả tiền khi nhận hàng',
  chuyen_khoan: 'Chuyển khoản',
  tien_mat: 'Tiền mặt',
};

export const WALLETS = ['tien_mat', 'ngan_hang'] as const;
export type Wallet = (typeof WALLETS)[number];
export const WALLET_LABEL: Record<Wallet, string> = {
  tien_mat: 'Tiền mặt',
  ngan_hang: 'Ngân hàng',
};

export type LedgerKind = 'thu' | 'chi';
interface LedgerCategory {
  label: string;
  kind: LedgerKind;
  /** Dòng vốn: có vào sổ quỹ nhưng không tính vào lãi lỗ. */
  capital?: boolean;
  /** Chỉ hệ thống tự ghi. */
  auto?: boolean;
}
export const LEDGER_CATEGORIES = {
  ban_hang: { label: 'Bán hàng', kind: 'thu' },
  thu_khac: { label: 'Thu khác', kind: 'thu' },
  gop_von: { label: 'Góp vốn', kind: 'thu', capital: true },
  nguyen_lieu: { label: 'Len và phụ liệu', kind: 'chi' },
  dong_goi: { label: 'Đóng gói', kind: 'chi' },
  van_chuyen: { label: 'Vận chuyển', kind: 'chi' },
  cong_moc: { label: 'Công móc thuê', kind: 'chi' },
  quang_cao: { label: 'Quảng cáo', kind: 'chi' },
  mat_bang: { label: 'Mặt bằng, điện nước', kind: 'chi' },
  hoan_tien: { label: 'Hoàn tiền khách', kind: 'chi', auto: true },
  chi_khac: { label: 'Chi khác', kind: 'chi' },
  rut_von: { label: 'Rút vốn', kind: 'chi', capital: true },
} as const satisfies Record<string, LedgerCategory>;
export type LedgerCategoryId = keyof typeof LEDGER_CATEGORIES;
export const ledgerCategory = (id: string): LedgerCategory =>
  (LEDGER_CATEGORIES as Record<string, LedgerCategory>)[id] ?? { label: id, kind: 'chi' };

export interface ShopSettings {
  name: string;
  tagline: string;
  phone: string;
  zalo: string;
  facebook: string;
  address: string;
  /** Tỉnh thành của shop, để tính phí nội tỉnh. */
  province: string;
  shipLocal: number;
  shipFar: number;
  /** Đơn từ mức này được miễn phí giao; 0 là không áp dụng. */
  freeShipFrom: number;
  bankBin: string;
  bankAccount: string;
  bankHolder: string;
  openingCash: number;
  openingBank: number;
}
export const DEFAULT_SETTINGS: ShopSettings = {
  name: 'Một Cuộn',
  tagline: 'Đồ móc len làm tay',
  phone: '',
  zalo: '',
  facebook: '',
  address: '',
  province: 'TP. Hồ Chí Minh',
  shipLocal: 20000,
  shipFar: 35000,
  freeShipFrom: 500000,
  bankBin: '',
  bankAccount: '',
  bankHolder: '',
  openingCash: 0,
  openingBank: 0,
};

/** 34 tỉnh thành theo địa giới từ 01/07/2025. */
export const PROVINCES = [
  'An Giang', 'Bắc Ninh', 'Cà Mau', 'Cần Thơ', 'Cao Bằng', 'Đà Nẵng', 'Đắk Lắk', 'Điện Biên',
  'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Nội', 'Hà Tĩnh', 'Hải Phòng', 'Huế', 'Hưng Yên',
  'Khánh Hoà', 'Lai Châu', 'Lâm Đồng', 'Lạng Sơn', 'Lào Cai', 'Nghệ An', 'Ninh Bình', 'Phú Thọ',
  'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh', 'Thái Nguyên', 'Thanh Hoá',
  'TP. Hồ Chí Minh', 'Tuyên Quang', 'Vĩnh Long',
]; // prettier-ignore

export function shippingFee(s: ShopSettings, province: string, subtotal: number) {
  if (s.freeShipFrom > 0 && subtotal >= s.freeShipFrom) return 0;
  return province === s.province ? s.shipLocal : s.shipFar;
}

const vnd = new Intl.NumberFormat('vi-VN');
export const money = (n: number) => `${vnd.format(n)}đ`;
export const number = (n: number) => vnd.format(n);

const VN = 'Asia/Ho_Chi_Minh';
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: VN });
/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD. */
export const vnDay = (d: Date | number = new Date()) => dayFmt.format(d);
const dateFmt = new Intl.DateTimeFormat('vi-VN', { timeZone: VN, day: '2-digit', month: '2-digit', year: 'numeric' }); // prettier-ignore
export const showDate = (d: Date | number) => dateFmt.format(d);
/** dd/mm hh:mm theo giờ Việt Nam. */
export function showTime(d: Date | number) {
  const s = new Date(Number(d) + 7 * 36e5).toISOString();
  return `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)}`;
}
/** YYYY-MM-DD sang dd/mm/yyyy. */
export const showDay = (day: string) => day.split('-').reverse().join('/');

/** Chuẩn hoá số điện thoại di động Việt Nam về dạng 0xxxxxxxxx, sai thì trả null. */
export function normalizePhone(raw: string) {
  const d = raw.replace(/[\s.\-()]/g, '').replace(/^\+?84/, '0');
  return /^0[35789]\d{8}$/.test(d) ? d : null;
}

export function slugify(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
/** Bỏ dấu để tìm "gau" ra "Gấu". */
export const fold = (s: string) => slugify(s).replaceAll('-', ' ');
