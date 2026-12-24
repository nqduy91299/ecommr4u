import type { Category } from '../lib/domain';

/** Danh mục khởi đầu. Tên, giá và mô tả là gợi ý để shop sửa lại cho đúng hàng thật. */
export interface SeedProduct {
  slug: string;
  name: string;
  category: Category;
  summary: string;
  description: string;
  material: string;
  heightMm: number;
  widthMm: number;
  price: number;
  cost: number;
  customFee: number;
  leadDays: number;
  model: string;
  ground: string;
  variants: { name: string; colors: string[]; stock: number }[];
}

const C = {
  sua: '#FFF6E6', kem: '#FFE9B8', chanh: '#FFE04A', nghe: '#F7B71D', cam: '#F47B20', sanho: '#FF7F6B',
  do: '#E23B3B', ruou: '#8E1B3A', sen: '#F0508C', phan: '#FFB1C6', mon: '#B79AE0', sim: '#6B3FA0',
  than: '#2B2166', coban: '#2458D3', troi: '#8FCBF2', vit: '#0C7C86', bacha: '#A8E0C2', ma: '#8CC63F',
  chuoi: '#3E9B5B', be: '#E0C08F', mat: '#C98A4B', cacao: '#6B4226', khoi: '#A9ABB3', chi: '#3B3D45',
}; // prettier-ignore

const cotton = 'Len cotton sữa 5 mm, nhồi bông gòn, mắt nhựa có chốt';

export const CATALOG: SeedProduct[] = [
  {
    slug: 'gau-mat-ong', name: 'Gấu Mật Ong', category: 'thu-bong', model: 'gau', ground: '#FFC2D4',
    summary: 'Gấu ngồi quàng khăn, ôm vừa một vòng tay em bé.',
    description: 'Móc mũi đơn từ mông lên đầu, chừng hai nghìn mũi. Khăn móc rời nên tháo ra giặt riêng được. Tay chân nhồi vừa phải để gấu ngồi vững trên kệ.',
    material: cotton, heightMm: 150, widthMm: 100, price: 285000, cost: 95000, customFee: 30000, leadDays: 5,
    variants: [
      { name: 'Nâu mật, khăn đỏ', colors: [C.mat, C.kem, C.do], stock: 6 },
      { name: 'Kem bơ, khăn xanh', colors: [C.kem, C.sua, C.coban], stock: 4 },
      { name: 'Ca cao, khăn nghệ', colors: [C.cacao, C.be, C.nghe], stock: 3 },
    ],
  },
  {
    slug: 'tho-yem', name: 'Thỏ Mặc Yếm', category: 'thu-bong', model: 'tho', ground: '#F7B71D',
    summary: 'Tai dài đứng được, yếm móc liền thân.',
    description: 'Đổi màu ngay trên vòng móc nên yếm liền với thân, không có đường may để bé giật. Tai hai màu có lõi mềm bên trong.',
    material: cotton, heightMm: 190, widthMm: 80, price: 265000, cost: 88000, customFee: 30000, leadDays: 5,
    variants: [
      { name: 'Trắng, yếm xanh trời', colors: [C.sua, C.troi, C.phan], stock: 5 },
      { name: 'Hồng phấn, yếm đỏ rượu', colors: [C.phan, C.ruou, C.sua], stock: 3 },
      { name: 'Xám khói, yếm nghệ', colors: [C.khoi, C.nghe, C.phan], stock: 2 },
    ],
  },
  {
    slug: 'ech-ngoi-chom', name: 'Ếch Ngồi Chồm Hổm', category: 'thu-bong', model: 'ech', ground: '#8FCBF2',
    summary: 'Cười cả ngày, để bàn làm việc rất hợp.',
    description: 'Bốn chân móc rời rồi khâu vào thân, đáy nặng để không lật. Nụ cười thêu tay nên mỗi bé cười một kiểu.',
    material: cotton, heightMm: 125, widthMm: 115, price: 245000, cost: 82000, customFee: 30000, leadDays: 5,
    variants: [
      { name: 'Xanh lá mạ', colors: [C.ma, C.kem, C.phan], stock: 7 },
      { name: 'Bạc hà', colors: [C.bacha, C.sua, C.sanho], stock: 4 },
      { name: 'Hồng cánh sen', colors: [C.sen, C.phan, C.kem], stock: 2 },
    ],
  },
  {
    slug: 'bach-tuoc-xoan', name: 'Bạch Tuộc Xoắn', category: 'thu-bong', model: 'bach-tuoc', ground: '#A8E0C2',
    summary: 'Tám xúc tu xoắn, cầm bóp cho đỡ căng thẳng.',
    description: 'Xúc tu móc kín từng cái một rồi uốn cong. Đầu nhồi chặt để giữ dáng tròn.',
    material: cotton, heightMm: 100, widthMm: 130, price: 225000, cost: 78000, customFee: 30000, leadDays: 6,
    variants: [
      { name: 'Khoai môn', colors: [C.mon, C.sim, C.phan], stock: 5 },
      { name: 'San hô', colors: [C.sanho, C.do, C.kem], stock: 3 },
      { name: 'Xanh cô ban', colors: [C.troi, C.coban, C.phan], stock: 0 },
    ],
  },
  {
    slug: 'ca-voi-phun-nuoc', name: 'Cá Voi Phun Nước', category: 'thu-bong', model: 'ca-voi', ground: '#FF7F6B',
    summary: 'Bụng trắng, đuôi vểnh, có tia nước trên lưng.',
    description: 'Thân móc một mạch từ mũi tới đuôi. Tia nước bện từ ba sợi len, có dây kẽm bọc mềm bên trong.',
    material: cotton, heightMm: 100, widthMm: 130, price: 235000, cost: 80000, customFee: 30000, leadDays: 5,
    variants: [
      { name: 'Xanh cô ban', colors: [C.coban, C.sua, C.troi], stock: 5 },
      { name: 'Xanh cổ vịt', colors: [C.vit, C.kem, C.bacha], stock: 3 },
      { name: 'Hồng phấn', colors: [C.phan, C.sua, C.troi], stock: 3 },
    ],
  },
  {
    slug: 'ga-con-tron', name: 'Gà Con Tròn Vo', category: 'thu-bong', model: 'ga-con', ground: '#0C7C86',
    summary: 'Tròn như quả trứng, vừa lòng bàn tay.',
    description: 'Món dễ tặng nhất shop. Đáy phẳng nên đứng được trên bàn học.',
    material: cotton, heightMm: 105, widthMm: 80, price: 165000, cost: 52000, customFee: 25000, leadDays: 3,
    variants: [
      { name: 'Vàng chanh', colors: [C.chanh, C.cam, C.do], stock: 9 },
      { name: 'Trắng sữa', colors: [C.sua, C.nghe, C.do], stock: 6 },
      { name: 'Hồng phấn', colors: [C.phan, C.cam, C.sen], stock: 4 },
    ],
  },
  {
    slug: 'xuong-rong-khong-gai', name: 'Xương Rồng Không Gai', category: 'hoa', model: 'xuong-rong', ground: '#FFE04A',
    summary: 'Không cần tưới, sống mãi trên bàn.',
    description: 'Chín múi móc sợi sau để nổi gân. Chậu móc liền, bên trong chèn đế cứng nên không đổ. Hoa trên đỉnh tháo ra cài áo được.',
    material: 'Len cotton sữa 5 mm, đế nhựa cứng, bông gòn', heightMm: 130, widthMm: 95, price: 195000, cost: 64000, customFee: 25000, leadDays: 4,
    variants: [
      { name: 'Chậu san hô, hoa sen', colors: [C.chuoi, C.sanho, C.sen, C.cacao], stock: 6 },
      { name: 'Chậu cô ban, hoa vàng', colors: [C.ma, C.coban, C.chanh, C.cacao], stock: 4 },
      { name: 'Chậu trắng, hoa đỏ', colors: [C.vit, C.sua, C.do, C.cacao], stock: 3 },
    ],
  },
  {
    slug: 'bo-tulip-5-bong', name: 'Bó Tulip 5 Bông', category: 'hoa', model: 'tulip', ground: '#B79AE0',
    summary: 'Hoa không héo, tặng rồi để cả năm.',
    description: 'Năm bông, ba lá, thân có lõi kẽm bọc len nên uốn được dáng. Buộc sẵn nơ, có thể cắm bình.',
    material: 'Len cotton sữa 4 mm, lõi kẽm bọc nhựa', heightMm: 190, widthMm: 110, price: 320000, cost: 110000, customFee: 40000, leadDays: 5,
    variants: [
      { name: 'Sen và chanh', colors: [C.sen, C.chanh, C.chuoi, C.sua], stock: 5 },
      { name: 'Đỏ và hồng phấn', colors: [C.do, C.phan, C.chuoi, C.sua], stock: 5 },
      { name: 'Trắng và khoai môn', colors: [C.sua, C.sim, C.chuoi, C.phan], stock: 2 },
    ],
  },
  {
    slug: 'tui-ke-soc', name: 'Túi Kẻ Sọc', category: 'tui-non', model: 'tui-soc', ground: '#FFB1C6',
    summary: 'Đựng vừa ví, sổ tay và chai nước nhỏ.',
    description: 'Móc sợi đôi nên đứng dáng, quai dày không cấn vai. Miệng túi viền thêm hai hàng mũi rút cho khỏi giãn.',
    material: 'Len sợi dệt 100% cotton, chập đôi', heightMm: 190, widthMm: 150, price: 345000, cost: 125000, customFee: 40000, leadDays: 7,
    variants: [
      { name: 'Cô ban, quai cam', colors: [C.coban, C.sua, C.cam], stock: 4 },
      { name: 'Đỏ ớt, quai rượu', colors: [C.do, C.phan, C.ruou], stock: 3 },
      { name: 'Lá chuối, quai nâu', colors: [C.chuoi, C.kem, C.cacao], stock: 2 },
    ],
  },
  {
    slug: 'non-bucket-hai-mau', name: 'Nón Bucket Hai Màu', category: 'tui-non', model: 'non-bucket', ground: '#F47B20',
    summary: 'Vành rộng che nắng, gập bỏ túi được.',
    description: 'Vòng đầu 56 tới 58 cm, sợi cotton thoáng nên đội mùa nắng không bí. Muốn vòng đầu khác thì ghi chú khi đặt.',
    material: 'Len sợi dệt 100% cotton', heightMm: 115, widthMm: 230, price: 255000, cost: 86000, customFee: 30000, leadDays: 5,
    variants: [
      { name: 'Bạc hà và cổ vịt', colors: [C.bacha, C.vit, C.chanh], stock: 4 },
      { name: 'Kem và ca cao', colors: [C.kem, C.cacao, C.sua], stock: 5 },
      { name: 'Khoai môn và tím sim', colors: [C.mon, C.sim, C.phan], stock: 1 },
    ],
  },
  {
    slug: 'moc-khoa-dau-tay', name: 'Móc Khoá Dâu Tây', category: 'do-nho', model: 'moc-khoa-dau', ground: '#8CC63F',
    summary: 'Quà kèm, quà cảm ơn, quà cho chính mình.',
    description: 'Móc sợi nhỏ 2,5 mm, từng hạt dâu thêu tay. Dây treo chịu được một chùm chìa khoá.',
    material: 'Len cotton 2,5 mm, bông gòn', heightMm: 90, widthMm: 50, price: 65000, cost: 18000, customFee: 10000, leadDays: 2,
    variants: [
      { name: 'Đỏ chín', colors: [C.do, C.chuoi, C.kem, C.sua], stock: 18 },
      { name: 'Hồng phấn', colors: [C.phan, C.chuoi, C.sua, C.sen], stock: 12 },
      { name: 'Trắng sữa', colors: [C.sua, C.ma, C.do, C.phan], stock: 8 },
    ],
  },
  {
    slug: 'lot-ly-hoa-cuc', name: 'Lót Ly Hoa Cúc (cặp)', category: 'do-nho', model: 'lot-ly-hoa', ground: '#6B3FA0',
    summary: 'Một cặp hai chiếc, thấm nước, giặt máy được.',
    description: 'Đường kính 11 cm, vừa ly cà phê và ly trà đá cỡ lớn. Bán theo cặp.',
    material: 'Len 100% cotton', heightMm: 5, widthMm: 110, price: 85000, cost: 24000, customFee: 10000, leadDays: 2,
    variants: [
      { name: 'Trắng viền cô ban', colors: [C.nghe, C.sua, C.coban], stock: 14 },
      { name: 'Hồng viền đỏ', colors: [C.chanh, C.phan, C.do], stock: 10 },
      { name: 'Xanh trời viền trắng', colors: [C.sua, C.troi, C.sua], stock: 7 },
    ],
  },
]; // prettier-ignore

export const CARE =
  'Giặt tay với nước mát và xà phòng dịu, bóp nhẹ rồi phơi nằm chỗ râm. Không vắt xoắn, không sấy.';
export const posterPath = (slug: string, i: number) => `/san-pham/${slug}-${i + 1}.webp`;
