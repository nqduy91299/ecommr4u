import { and, asc, eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { renderSVG } from 'uqr';
import { ClearCart } from '@/components/shop/clear-cart';
import { ProductImage } from '@/components/shop/product-image';
import { Shell } from '@/components/shop/shell';
import { Swatches } from '@/components/shop/swatches';
import { db, t } from '@/lib/db';
import { ORDER_STATUS_LABEL, type OrderStatus, PAYMENT_LABEL, money, showTime } from '@/lib/domain';
import { getSettings } from '@/lib/server/catalog';
import { bankName, vietQr } from '@/lib/vietqr';

export const metadata: Metadata = {
  title: 'Đơn hàng',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function OrderPage(props: PageProps<'/don-hang/[code]'>) {
  return (
    <Shell ground="#FFE04A">
      <Suspense fallback={<div className="wrap min-h-[70svh] py-14 text-xl">Đang mở đơn…</div>}>
        <OrderView {...props} />
      </Suspense>
    </Shell>
  );
}

const FLOW: OrderStatus[] = ['moi', 'xac_nhan', 'dang_moc', 'dang_giao', 'hoan_tat'];

async function OrderView({ params, searchParams }: PageProps<'/don-hang/[code]'>) {
  const [{ code }, { k, moi }] = await Promise.all([params, searchParams]);
  if (typeof k !== 'string') notFound();
  const [o] = await db
    .select()
    .from(t.orders)
    .where(and(eq(t.orders.code, code), eq(t.orders.token, k)));
  if (!o) notFound();
  const [items, events, shop] = await Promise.all([
    db.select().from(t.orderItems).where(eq(t.orderItems.orderId, o.id)),
    db
      .select()
      .from(t.orderEvents)
      .where(eq(t.orderEvents.orderId, o.id))
      .orderBy(asc(t.orderEvents.createdAt)),
    getSettings(),
  ]);
  const custom = items.some((i) => i.custom);
  const flow = FLOW.filter((s) => s !== 'dang_moc' || custom || o.status === 'dang_moc');
  const at = flow.indexOf(o.status);
  const needPay =
    o.paymentMethod === 'chuyen_khoan' &&
    !o.paidAt &&
    o.status !== 'huy' &&
    shop.bankBin &&
    shop.bankAccount;
  const first = o.customerName.split(' ').at(-1);

  return (
    <>
      {moi ? <ClearCart /> : null}
      <div className="wrap pt-8 pb-10 md:pt-14">
        <h1 className="display text-4xl md:text-6xl">
          {o.status === 'huy'
            ? 'Đơn này đã huỷ'
            : moi
              ? `Cảm ơn ${first}, shop nhận đơn rồi`
              : ORDER_STATUS_LABEL[o.status]}
        </h1>
        <p className="mt-4 text-lg md:text-xl">
          Mã đơn <strong className="num select-all">{o.code}</strong>.{' '}
          {moi ? 'Bạn lưu trang này lại để xem đơn đang ở bước nào.' : null}
        </p>
        {o.status !== 'huy' ? (
          <ol
            className="mt-8 grid gap-1 md:auto-cols-fr md:grid-flow-col"
            aria-label="Các bước của đơn"
          >
            {flow.map((s, i) => (
              <li
                key={s}
                aria-current={i === at ? 'step' : undefined}
                className={`border-t-[6px] pt-2 text-lg ${i <= at ? 'border-ink font-bold' : 'border-ink/25'}`}
              >
                {ORDER_STATUS_LABEL[s]}
              </li>
            ))}
          </ol>
        ) : null}
      </div>
      <div className="bg-paper text-ink flex-1">
        <div className="wrap grid gap-x-16 gap-y-12 py-12 md:py-16 lg:grid-cols-[1fr_24rem]">
          <div>
            {needPay ? (
              <section
                aria-labelledby="tra-tien"
                className="mb-12 grid gap-6 sm:grid-cols-[15rem_1fr] sm:items-center"
              >
                <div
                  role="img"
                  aria-label={`Mã VietQR chuyển ${money(o.total)} tới ${bankName(shop.bankBin)} ${shop.bankAccount}`}
                  className="max-w-60 [&_svg]:h-auto [&_svg]:w-full"
                  dangerouslySetInnerHTML={{
                    __html: renderSVG(
                      vietQr({
                        bin: shop.bankBin,
                        account: shop.bankAccount,
                        amount: o.total,
                        memo: o.code,
                      }),
                      { ecc: 'M', border: 1, blackColor: '#231a55', whiteColor: '#ffffff' },
                    ),
                  }}
                />
                <div>
                  <h2 id="tra-tien" className="text-2xl font-bold">
                    Quét để chuyển {money(o.total)}
                  </h2>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-lg">
                    <dt className="text-soft">Ngân hàng</dt>
                    <dd>{bankName(shop.bankBin)}</dd>
                    <dt className="text-soft">Số tài khoản</dt>
                    <dd className="num select-all">{shop.bankAccount}</dd>
                    <dt className="text-soft">Chủ tài khoản</dt>
                    <dd>{shop.bankHolder}</dd>
                    <dt className="text-soft">Nội dung</dt>
                    <dd className="num font-bold select-all">{o.code}</dd>
                  </dl>
                  <p className="text-soft mt-3">
                    Shop kiểm tra tài khoản rồi đổi đơn sang “Đã nhận tiền”.
                  </p>
                </div>
              </section>
            ) : null}
            <h2 className="text-2xl font-bold">Món đã đặt</h2>
            <ul className="mt-2">
              {items.map((i) => (
                <li key={i.id} className="border-line flex gap-4 border-b py-4">
                  <div className="bg-wash size-20 shrink-0">
                    <ProductImage src={i.image} alt="" sizes="80px" className="size-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{i.name}</p>
                    <p className="text-soft flex flex-wrap items-center gap-x-2">
                      {i.variantName}
                      {i.custom ? <Swatches colors={i.custom.colors} /> : null}
                      {i.custom?.tag ? `thêu “${i.custom.tag}”` : null}
                    </p>
                  </div>
                  <p className="num text-right">
                    {i.qty} × {money(i.unitPrice)}
                  </p>
                </li>
              ))}
            </ul>
            <dl className="num mt-4 ml-auto max-w-xs space-y-1 text-lg">
              {(
                [
                  ['Tiền hàng', o.subtotal],
                  ...(o.discount ? [['Giảm', -o.discount]] : []),
                  ['Phí giao', o.shippingFee],
                ] as [string, number][]
              ).map((r) =>
                r ? (
                  <div key={r[0]} className="flex justify-between">
                    <dt className="text-soft">{r[0]}</dt>
                    <dd>{r[1] === 0 ? 'miễn phí' : money(r[1])}</dd>
                  </div>
                ) : null,
              )}
              <div className="flex justify-between pt-1 text-xl font-bold">
                <dt>Tổng</dt>
                <dd>{money(o.total)}</dd>
              </div>
            </dl>
          </div>
          <aside className="space-y-8 text-lg">
            <div>
              <h2 className="text-2xl font-bold">Giao tới</h2>
              <p className="mt-2">
                {o.customerName}
                <br />
                {o.address}
                {o.province ? `, ${o.province}` : null}
              </p>
              {o.trackingCode ? (
                <p className="mt-2">
                  Mã vận đơn <strong className="num select-all">{o.trackingCode}</strong>
                </p>
              ) : null}
            </div>
            <div>
              <h2 className="text-2xl font-bold">Trả tiền</h2>
              <p className="mt-2">
                {PAYMENT_LABEL[o.paymentMethod]}
                {o.paidAt ? ', đã nhận tiền' : null}
              </p>
            </div>
            <div>
              <h2 className="text-2xl font-bold">Nhật ký</h2>
              <ol className="mt-2 space-y-1">
                {events.map((e) => (
                  <li key={e.id} className="flex justify-between gap-4">
                    {e.label}{' '}
                    <time className="num text-soft shrink-0" dateTime={e.createdAt.toISOString()}>
                      {showTime(e.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            </div>
            {o.status === 'hoan_tat' ? (
              <Link href="/khach-ke#ke" className="btn">
                Kể về món vừa nhận
              </Link>
            ) : shop.phone ? (
              <a href={`tel:${shop.phone}`} className="btn btn-line">
                Gọi shop
              </a>
            ) : null}
          </aside>
        </div>
      </div>
    </>
  );
}
