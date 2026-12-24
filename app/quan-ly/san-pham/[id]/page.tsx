import { AdminPage } from '@/components/admin/admin-page';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductEditor } from '@/components/admin/product-editor';
import { listProducts } from '@/lib/server/admin-queries';
import { requireAdmin } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Sửa sản phẩm' };

export default function Page(props: PageProps<'/quan-ly/san-pham/[id]'>) {
  return (
    <AdminPage at="san-pham">
      <EditProduct {...props} />
    </AdminPage>
  );
}

async function EditProduct({ params }: PageProps<'/quan-ly/san-pham/[id]'>) {
  await requireAdmin();
  const { id } = await params;
  const p = id === 'moi' ? null : (await listProducts()).find((x) => x.id === id);
  if (p === undefined) notFound();
  return (
    <div className="max-w-6xl">
      <Link href="/quan-ly/san-pham" className="text-soft mb-3 inline-block py-1 hover:underline">
        Về danh sách sản phẩm
      </Link>
      <ProductEditor
        key={p?.updatedAt.getTime() ?? 'moi'}
        p={
          p
            ? {
                id: p.id,
                name: p.name,
                slug: p.slug,
                category: p.category,
                summary: p.summary,
                description: p.description,
                material: p.material,
                care: p.care,
                heightMm: p.heightMm,
                widthMm: p.widthMm,
                price: p.price,
                compareAt: p.compareAt ?? 0,
                cost: p.cost,
                model: p.model,
                allowCustom: p.allowCustom,
                customFee: p.customFee,
                leadDays: p.leadDays,
                lowStock: p.lowStock,
                ground: p.ground,
                status: p.status,
                rank: p.rank,
                variants: p.variants.map(({ id, name, colors, image, stock }) => ({
                  id,
                  name,
                  colors,
                  image,
                  stock,
                })),
              }
            : null
        }
      />
    </div>
  );
}
