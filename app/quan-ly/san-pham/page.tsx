import { AdminPage } from '@/components/admin/admin-page';
import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Empty, PageHead, td, th } from '@/components/admin/ui';
import { ProductImage } from '@/components/shop/product-image';
import { CATEGORY_LABEL, money } from '@/lib/domain';
import { listProducts } from '@/lib/server/admin-queries';
import { requireAdmin } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Sản phẩm' };

export default function Page(props: PageProps<'/quan-ly/san-pham'>) {
  return (
    <AdminPage at="san-pham">
      <Products {...props} />
    </AdminPage>
  );
}

async function Products({ searchParams }: PageProps<'/quan-ly/san-pham'>) {
  await requireAdmin();
  const { q } = await searchParams;
  const find = typeof q === 'string' ? q : '';
  const list = await listProducts(find);
  return (
    <div className="max-w-6xl">
      <PageHead title="Sản phẩm">
        <Form action="/quan-ly/san-pham" role="search">
          <input
            key={find}
            type="search"
            name="q"
            defaultValue={find}
            aria-label="Tìm sản phẩm"
            placeholder="Tìm theo tên…"
            autoComplete="off"
            className="field field-sm w-52"
          />
        </Form>
        <Link href="/quan-ly/san-pham/moi" className="btn btn-sm">
          <Plus aria-hidden size={18} strokeWidth={2.4} /> Thêm món
        </Link>
      </PageHead>
      {list.length ? (
        <div className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
          <table className="num w-full min-w-3xl">
            <thead>
              <tr className="border-line border-b">
                <th className={th} colSpan={2}>
                  Món
                </th>
                <th className={th}>Tồn theo màu</th>
                <th className={`${th} text-right`}>Giá bán</th>
                <th className={`${th} text-right`}>Lãi gộp</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-line hover:bg-wash relative border-b">
                  <td className={`${td} w-16`}>
                    <div className="size-14" style={{ background: p.ground }}>
                      <ProductImage
                        src={p.variants[0]?.image ?? null}
                        alt=""
                        sizes="56px"
                        className="size-full"
                      />
                    </div>
                  </td>
                  <td className={td}>
                    <Link
                      href={`/quan-ly/san-pham/${p.id}`}
                      className="font-bold after:absolute after:inset-0"
                    >
                      {p.name}
                    </Link>
                    <div className="text-soft text-[0.95rem]">
                      {CATEGORY_LABEL[p.category]}
                      {p.status === 'an' ? ', đang ẩn' : ''}
                    </div>
                  </td>
                  <td className={td}>
                    <ul>
                      {p.variants.map((v) => (
                        <li
                          key={v.id}
                          className={v.stock <= p.lowStock ? 'text-do font-semibold' : ''}
                        >
                          {v.name}: {v.stock}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className={`${td} text-right`}>{money(p.price)}</td>
                  <td className={`${td} text-right`}>
                    {money(p.price - p.cost)}
                    <div className="text-soft text-[0.95rem]">
                      {p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0}%
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title={find ? `Không có món nào tên “${find}”` : 'Chưa có món nào'}>
          {find ? 'Bạn thử từ khác.' : 'Bấm Thêm món để đăng món đầu tiên.'}
        </Empty>
      )}
    </div>
  );
}
