# Thiết kế

## Ý tưởng

Thẻ màu len ngoài tiệm: các ô màu đậm nằm sát nhau, không viền, không bo góc, không bóng. Màu của trang chính là màu len. Mực là tím than, nên không cần đen.

Tránh hai lối mòn của shop đồ len: nền be với chữ có chân, và phấn hồng nhạt khắp nơi.

## Màu

| Tên        | Mã              | Dùng cho                                  |
| ---------- | --------------- | ----------------------------------------- |
| Tím than   | `#231A55`       | chữ, nút chính, chân trang                |
| Xám tím    | `#5A5283`       | chữ phụ                                   |
| Trắng      | `#FFFFFF`       | nền nội dung và trang quản lý             |
| Tím nhạt   | `#F5F3FB`       | nền phụ trong trang quản lý               |
| 24 màu len | `lib/shades.ts` | nền ô sản phẩm, nền đầu trang, mô hình 3D |

Biểu đồ: thu `#2458D3`, chi `#E2620E` (đã kiểm với người mù màu). Chữ trên nền màu chọn bằng `inkOn()` theo tương phản thật.

## Chữ

- **Paytone One** cho tiêu đề cửa hàng: nét mập, đầu nét tròn như sợi len, dấu tiếng Việt vẽ kỹ.
- **Hanken Grotesk** cho mọi thứ còn lại, và cho toàn bộ trang quản lý. Số dùng `tabular-nums`.

## Chuyển động

Một khoảnh khắc lớn: sợi tháo ra và móc lại theo nhịp cuộn ở trang chủ. Phần còn lại chỉ để phản hồi: nút lún 3% khi bấm, giỏ hàng trượt 380 ms, ảnh sản phẩm bay từ ô lưới sang trang chi tiết. Trang quản lý không có chuyển động trang trí. Tôn trọng `prefers-reduced-motion`.

## Hình khối

Ô sản phẩm vuông cạnh. Nút và bộ lọc bo tròn hẳn. Ô nhập bo 10 px. Không lồng thẻ trong thẻ, không nhãn nhỏ viết hoa trên tiêu đề, không vạch màu một bên.
