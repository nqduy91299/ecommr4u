import { AdminPage } from '@/components/admin/admin-page';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OrderActions } from '@/components/admin/order-actions';
import { PrintButton } from '@/components/admin/print-button';
import { PageHead, StatusTag } from '@/components/admin/ui';
import { ProductImage } from '@/components/shop/product-image';
import { CHANNEL_LABEL, PAYMENT_LABEL, money, showTime } from '@/lib/domain';
import { getOrder } from '@/lib/server/admin-queries';
import { requireAdmin } from '@/lib/server/auth';
import { shadeOf } from '@/lib/shades';
import { modelById } from '@/lib/yarn3d/models';

export const metadata: Metadata = { title: 'Chi tiết đơn' };

export default function Page(props: PageProps<'/quan-ly/don/[id]'>) {
  return (
    <AdminPage at="don">
      <OrderDetail {...props} />
    </AdminPage>
  );
}

async function OrderDetail({ params }: PageProps<'/quan-ly/don/[id]'>) {
  await requireAdmin();
  const data = await getOrder((await params).id);
  if (!data) notFound();
  const { o, items, events } = data;
  return (
    <div className="max-w-5xl">
      <Link
        href="/quan-ly/don"
        className="no-print text-soft mb-3 inline-block py-1 hover:underline"
      >
        Về danh sách đơn
      </Link>
      <PageHead title={`Đơn ${o.code}`}>
        <StatusTag s={o.status} />
        <PrintButton />
        <Link
          href={`/don-hang/${o.code}?k=${o.token}`}
          className="btn btn-sm btn-line no-print"
          target="_blank"
        >
          Trang khách xem
        </Link>
      </PageHead>
      <OrderActions
        id={o.id}
        status={o.status}
        paid={!!o.paidAt}
        total={o.total}
        wallet={o.paymentMethod === 'chuyen_khoan' ? 'ngan_hang' : 'tien_mat'}
        trackingCode={o.trackingCode}
      />
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_19rem]">
        <section aria-label="Món trong đơn" className="min-w-0">
          <ul>
            {items.map((i) => {
              const parts = modelById(i.model)?.parts ?? [];
              return (
                <li key={i.id} className="border-line flex gap-4 border-b py-4 first:pt-0">
                  <div className="bg-wash size-20 shrink-0">
                    <ProductImage src={i.image} alt="" sizes="80px" className="size-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{i.name}</p>
                    <p className="text-soft">{i.variantName}</p>
                    {i.custom ? (
                      <div className="bg-wash mt-2 rounded-[10px] p-3">
                        <p className="font-semibold">Bảng màu cần móc</p>
                        <ul className="mt-1 space-y-1">
                          {i.custom.colors.map((c, k) => (
                            <li key={k} className="flex items-center gap-2">
                              <span
                                aria-hidden
                                className="size-4 rounded-full ring-1 ring-black/20"
                                style={{ background: c }}
                              />
                              {parts[k]?.name ?? `Chi tiết ${k + 1}`}: {shadeOf(c)?.name}, mã{' '}
                              {shadeOf(c)?.code}
                            </li>
                          ))}
                        </ul>
                        {i.custom.tag ? <p className="mt-2">Thêu tên “{i.custom.tag}”</p> : null}
                        <Link
                          href={`/phoi-mau?mau=${i.model}&m=${i.custom.colors.map((c) => shadeOf(c)?.code).join('-')}`}
                          target="_blank"
                          className="no-print mt-1 inline-block py-1 font-semibold underline"
                        >
                          Xem mẫu 3D
                        </Link>
                      </div>
                    ) : null}
                  </div>
                  <p className="num shrink-0 text-right">
                    {i.qty} × {money(i.unitPrice)}
                    <br />
                    <strong>{money(i.qty * i.unitPrice)}</strong>
                  </p>
                </li>
              );
            })}
          </ul>
          <dl className="num mt-4 ml-auto max-w-xs space-y-1">
            <Row k="Tiền hàng" v={o.subtotal} />
            {o.discount ? <Row k="Giảm" v={-o.discount} /> : null}
            <Row k="Phí giao" v={o.shippingFee} />
            <div className="border-line flex justify-between border-t pt-2 text-lg font-bold">
              <dt>Tổng</dt>
              <dd>{money(o.total)}</dd>
            </div>
          </dl>
        </section>
        <aside className="space-y-6">
          <div>
            <h2 className="text-lg font-bold">Khách</h2>
            <p className="mt-1">
              {o.customerName}
              <br />
              {o.phone ? (
                <a href={`tel:${o.phone}`} className="num underline">
                  {o.phone}
                </a>
              ) : null}
            </p>
            <p className="mt-1">{[o.address, o.province].filter(Boolean).join(', ')}</p>
            {o.note ? (
              <p className="bg-chanh/40 mt-2 rounded-[10px] p-3">Khách nhắn: {o.note}</p>
            ) : null}
          </div>
          <div>
            <h2 className="text-lg font-bold">Trả tiền</h2>
            <p className="mt-1">
              {PAYMENT_LABEL[o.paymentMethod]},{' '}
              {o.paidAt ? `đã thu lúc ${showTime(o.paidAt)}` : 'chưa thu'}
            </p>
            <p className="text-soft">Từ {CHANNEL_LABEL[o.channel]}</p>
          </div>
          <div className="no-print">
            <h2 className="text-lg font-bold">Nhật ký</h2>
            <ol className="mt-1 space-y-1">
              {events.map((e) => (
                <li key={e.id} className="flex justify-between gap-3">
                  {e.label} <time className="num text-soft shrink-0">{showTime(e.createdAt)}</time>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
function Row({ k, v }: { k: string; v: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-soft">{k}</dt>
      <dd>{money(v)}</dd>
    </div>
  );
}
