# Một Cuộn

Hệ thống bán hàng cho shop móc len: cửa hàng có 3D, xưởng phối màu cho khách, đơn hàng, sổ thu chi và kho len. Next.js 16, React 19, Tailwind 4, SQLite/Turso.

![Trang chủ](app/opengraph-image.jpg)

## Chạy trên máy

Cần Node 22 trở lên và pnpm.

```bash
pnpm install
pnpm dev
```

Lần chạy đầu tự tạo `.env.local`, tạo cơ sở dữ liệu ở `data/shop.db` và nạp 12 món khởi đầu.

- Cửa hàng: http://localhost:3000
- Quản lý: http://localhost:3000/quan-ly, mật khẩu là dòng `ADMIN_PASSWORD` trong `.env.local`

Muốn xem trang quản lý khi đã có số liệu thì chạy `pnpm db:demo`. Lệnh này thêm đơn hàng, thu chi và kho len **mẫu** của hai tháng. Trước khi bán thật, chạy `pnpm db:reset` để xoá sạch.

## Trước khi mở bán

1. Vào **Cài đặt**: tên shop, điện thoại, phí giao, tài khoản ngân hàng, số dư đầu kỳ.
2. Vào **Sản phẩm**: sửa tên, giá, giá vốn, tồn kho theo hàng thật và tải ảnh chụp thật lên. Tên, giá, số ngày móc đang có chỉ là gợi ý.
3. Thử đặt một đơn, chuyển nó qua các bước tới Hoàn tất rồi xem dòng thu trong **Thu chi**.

## Đưa lên mạng

Vercel không giữ được tệp SQLite, nên cần một database [Turso](https://turso.tech) (cùng loại SQLite, có gói miễn phí). Đặt các biến sau trong Vercel:

| Biến                  | Giá trị                                                 |
| --------------------- | ------------------------------------------------------- |
| `DATABASE_URL`        | `libsql://...` của Turso                                |
| `DATABASE_AUTH_TOKEN` | token của Turso                                         |
| `ADMIN_PASSWORD`      | mật khẩu vào `/quan-ly`, từ 8 ký tự                     |
| `SESSION_SECRET`      | chuỗi ngẫu nhiên từ 32 ký tự: `openssl rand -base64 32` |
| `SITE_URL`            | `https://tenmien.vn`                                    |

`pnpm build` tự cập nhật bảng và nạp danh mục khởi đầu đúng một lần. Nếu thuê máy chủ riêng thì chỉ cần `pnpm build && pnpm start`, dữ liệu nằm trong `data/shop.db`; nhớ sao lưu cả `shop.db`, `shop.db-wal` và `shop.db-shm`.

## Có gì bên trong

**Khách hàng**

| Đường dẫn          | Việc                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------ |
| `/`                | Cuộn trang để thấy sợi len tháo khỏi con gấu rồi móc thành món khác                  |
| `/cua-hang`        | Lọc theo loại, tìm không dấu, sắp xếp                                                |
| `/cua-hang/[slug]` | Xoay 3D, so cỡ thật với điện thoại, xem móc lại từ đầu                               |
| `/phoi-mau`        | Đổi 24 màu len cho từng chi tiết, tua từng mũi móc, chép đường dẫn, tải ảnh, đặt móc |
| `/thanh-toan`      | Đặt hàng không cần tài khoản, trả khi nhận hoặc quét VietQR                          |
| `/don-hang`        | Tra đơn bằng mã và số điện thoại                                                     |
| `/khach-ke`        | Đánh giá kèm ảnh, chỉ nhận từ đơn đã giao xong                                       |

**Chủ shop** (`/quan-ly`): tổng quan, đơn hàng, sổ thu chi, sản phẩm, kho len, đánh giá, cài đặt.

### Tiền vào sổ thế nào

- Bấm **Đã nhận tiền** hoặc **Hoàn tất đơn** thì đơn tự ghi một dòng thu, đúng một lần.
- Huỷ đơn đã thu tiền thì hàng về kho và sổ ghi thêm một dòng hoàn tiền từ đúng quỹ đã nhận. Không xoá dấu vết.
- Nhập len ở **Kho len** thì tự ghi một dòng chi.
- Dòng tự ghi có hình ổ khoá, không sửa tay được. Dòng ghi tay thì sửa, xoá, hoàn tác được.
- Góp vốn và rút vốn vào quỹ nhưng không tính vào lãi lỗ.
- "Lãi" là thu trừ chi theo tiền thật. "Lãi gộp" theo món là giá bán trừ giá vốn.

## Lệnh

```bash
pnpm dev          # chạy để sửa
pnpm build        # đóng gói
pnpm start        # chạy bản đóng gói
pnpm test         # kiểm thử nghiệp vụ: đặt hàng, thu chi, kho, đánh giá, VietQR
pnpm lint
pnpm typecheck
pnpm db:demo      # thêm dữ liệu mẫu
pnpm db:reset     # xoá dữ liệu cục bộ, làm lại từ đầu
pnpm db:generate  # tạo migration sau khi sửa lib/db/schema.ts
```

## Mã nguồn

```
app/                 trang và route
components/shop      giao diện cửa hàng
components/three     khung 3D: màn mở đầu, thẻ màu, xưởng phối
components/admin     giao diện quản lý
lib/yarn3d           engine 3D và 12 mẫu len
lib/services         nghiệp vụ thuần, có test
lib/server           đọc dữ liệu có lưu đệm, đăng nhập, server action
lib/db               bảng, kết nối, hàng đợi ghi
scripts              nạp dữ liệu
```

### Engine 3D

Không dùng three.js. `lib/yarn3d` là engine WebGL2 viết riêng, cả engine lẫn 12 mẫu khoảng 17 KB sau nén, không tải mô hình nào về máy khách.

- Mỗi mẫu được dựng bằng đúng cách móc thật: từng vòng xoắn ốc, từng mũi đơn. Con gấu có 1.968 mũi.
- Cả thân món vẽ trong một lệnh instancing. Một khung hình đang móc, kể cả bóng đổ, tốn 11 lệnh vẽ.
- Vì các mũi xếp đúng thứ tự móc, "móc dần" chỉ là đổi số mũi cần vẽ. Đổi màu chỉ là đổi một uniform.
- Chỉ vẽ khi có gì chuyển động, dừng khi ra khỏi màn hình, tự hạ độ phân giải trên máy yếu.

Thêm mẫu mới trong `lib/yarn3d/models.ts`: dùng `lathe` cho khối tròn xoay, `tube` cho ống uốn, `sew` cho nét thêu, `eyes` cho mắt nhựa. Mẫu mới tự hiện trong trang sửa sản phẩm, ở đó có nút chụp ảnh sản phẩm từ mô hình.

## Chưa có

- Báo đơn mới qua Zalo, email hay điện thoại. Đơn mới chỉ hiện trong trang quản lý.
- Tự đối soát chuyển khoản. Shop nhìn tài khoản rồi bấm Đã nhận.
- Nhiều tài khoản nhân viên. Hiện dùng chung một mật khẩu.

Hướng thiết kế nằm ở [DESIGN.md](DESIGN.md), đối tượng và nguyên tắc ở [PRODUCT.md](PRODUCT.md), các skill đã áp dụng ở [docs/skills.md](docs/skills.md).

Font Paytone One và Hanken Grotesk dùng giấy phép OFL, kèm trong `app/fonts`.
