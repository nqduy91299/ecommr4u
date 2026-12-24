import { AdminPage } from '@/components/admin/admin-page';
import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Empty, PageHead, StatusTag, td, th } from '@/components/admin/ui';
import { CHANNEL_LABEL, ORDER_STATUSES, ORDER_STATUS_LABEL, money, showTime } from '@/lib/domain';
import { PAGE, listOrders } from '@/lib/server/admin-queries';
import { requireAdmin } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Đơn hàng' };

export default function Page(props: PageProps<'/quan-ly/don'>) {
  return (
    <AdminPage at="don">
      <Orders {...props} />
    </AdminPage>
  );
}

async function Orders({ searchParams }: PageProps<'/quan-ly/don'>) {
  await requireAdmin();
  const s = await searchParams;
  const tt = typeof s.tt === 'string' ? s.tt : '';
  const q = typeof s.q === 'string' ? s.q : '';
  const page = Math.max(1, Number(s.trang) || 1);
  const { rows, total } = await listOrders({ status: tt, q, page });
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (n: { tt?: string; trang?: number }) => {
    const u = new URLSearchParams();
    const st = n.tt ?? tt;
    if (st) u.set('tt', st);
    if (q) u.set('q', q);
    if (n.trang && n.trang > 1) u.set('trang', String(n.trang));
    return `/quan-ly/don${u.size ? `?${u}` : ''}`;
  };
  const tabs = [
    { id: '', label: 'Tất cả' },
    ...ORDER_STATUSES.map((id) => ({ id, label: ORDER_STATUS_LABEL[id] })),
    { id: 'chua_tra', label: 'Chưa thu tiền' },
  ];
  return (
    <div className="max-w-6xl">
      <PageHead title="Đơn hàng">
        <Link href="/quan-ly/don/moi" className="btn btn-sm">
          <Plus aria-hidden size={18} strokeWidth={2.4} /> Tạo đơn
        </Link>
      </PageHead>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <nav
          aria-label="Lọc theo bước"
          className="-mx-5 flex scrollbar-none gap-1 overflow-x-auto px-5 xl:mx-0 xl:px-0"
        >
          {tabs.map((x) => (
            <Link
              key={x.id}
              href={href({ tt: x.id })}
              aria-current={x.id === tt ? 'true' : undefined}
              className="hover:bg-wash aria-[current]:bg-ink shrink-0 rounded-full px-4 py-2 font-medium aria-[current]:text-white"
            >
              {x.label}
            </Link>
          ))}
        </nav>
        <Form action="/quan-ly/don" role="search" className="xl:w-64">
          {tt ? <input type="hidden" name="tt" value={tt} /> : null}
          <input
            key={q}
            type="search"
            name="q"
            defaultValue={q}
            aria-label="Tìm đơn"
            placeholder="Mã, tên hoặc số điện thoại…"
            autoComplete="off"
            className="field field-sm"
          />
        </Form>
      </div>
      <div className="mt-5">
        {rows.length ? (
          <div className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
            <table className="num w-full min-w-3xl">
              <thead>
                <tr className="border-line border-b">
                  <th className={th}>Đơn</th>
                  <th className={th}>Khách</th>
                  <th className={th}>Món</th>
                  <th className={th}>Bước</th>
                  <th className={`${th} text-right`}>Tổng</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="border-line hover:bg-wash relative border-b">
                    <td className={td}>
                      <Link
                        href={`/quan-ly/don/${o.id}`}
                        className="font-bold after:absolute after:inset-0"
                      >
                        {o.code}
                      </Link>
                      <div className="text-soft text-[0.95rem]">
                        {showTime(o.createdAt)}, {CHANNEL_LABEL[o.channel]}
                      </div>
                    </td>
                    <td className={td}>
                      {o.customerName}
                      <div className="text-soft text-[0.95rem]">{o.phone}</div>
                    </td>
                    <td className={`${td} max-w-72`}>
                      <span className="line-clamp-2">{o.summary}</span>
                    </td>
                    <td className={td}>
                      <StatusTag s={o.status} />
                    </td>
                    <td className={`${td} text-right font-semibold`}>
                      {money(o.total)}
                      <div
                        className={`text-[0.95rem] font-normal ${o.paidAt ? 'text-la' : 'text-soft'}`}
                      >
                        {o.status === 'huy' ? '' : o.paidAt ? 'đã thu' : 'chưa thu'}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={q || tt ? 'Không có đơn nào khớp' : 'Chưa có đơn nào'}>
            {q || tt
              ? 'Bạn thử bỏ bớt điều kiện lọc.'
              : 'Đơn từ website tự hiện ở đây. Đơn qua Facebook, Zalo hay tại quầy thì bấm Tạo đơn.'}
          </Empty>
        )}
      </div>
      {pages > 1 ? (
        <nav aria-label="Trang" className="mt-6 flex items-center gap-3">
          {page > 1 ? (
            <Link href={href({ trang: page - 1 })} className="btn btn-sm btn-line">
              Trang trước
            </Link>
          ) : null}
          <span className="num text-soft">
            Trang {page} trên {pages}, {total} đơn
          </span>
          {page < pages ? (
            <Link href={href({ trang: page + 1 })} className="btn btn-sm btn-line">
              Trang sau
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
