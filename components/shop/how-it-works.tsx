import type { ShopSettings } from '@/lib/domain';
import { money } from '@/lib/domain';
import { ProductImage } from './product-image';

/** Ba bước là một trình tự thật nên có đánh số; ảnh là chính con gấu ở ba thời điểm. */
export function HowItWorks({ shop }: { shop: ShopSettings }) {
  const steps = [
    {
      img: '/san-pham/buoc-1.webp',
      title: 'Bạn chọn, hoặc tự phối',
      body: 'Món có sẵn thì shop gói gửi luôn. Món phối riêng, shop báo số ngày móc ngay trên trang sản phẩm.',
    },
    {
      img: '/san-pham/buoc-2.webp',
      title: 'Shop móc từng mũi',
      body: 'Bạn xem đơn đang ở bước nào bằng đường dẫn riêng, không cần tạo tài khoản.',
    },
    {
      img: '/san-pham/buoc-3.webp',
      title: 'Giao tới tay',
      body: `Trong ${shop.province} ${money(shop.shipLocal)}, nơi khác ${money(shop.shipFar)}${shop.freeShipFrom ? `. Đơn từ ${money(shop.freeShipFrom)} miễn phí giao` : ''}. Nhận hàng rồi trả tiền cũng được.`,
    },
  ];
  return (
    <section aria-labelledby="cach-dat" className="bg-chanh text-ink py-20 md:py-28">
      <div className="wrap">
        <h2 id="cach-dat" className="display max-w-3xl text-4xl md:text-6xl">
          Từ cuộn len tới cửa nhà bạn
        </h2>
        <ol className="mt-10 grid gap-x-10 gap-y-12 md:mt-14 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title}>
              <ProductImage
                src={s.img}
                alt=""
                sizes="(min-width: 48rem) 33vw, 100vw"
                className="-ml-4 aspect-square w-full max-md:max-w-80"
              />
              <h3 className="mt-2 text-2xl font-bold">
                {i + 1}. {s.title}
              </h3>
              <p className="mt-2 max-w-sm text-lg">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
