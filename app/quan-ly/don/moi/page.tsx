import { AdminPage } from '@/components/admin/admin-page';
import type { Metadata } from 'next';
import { ManualOrder } from '@/components/admin/manual-order';
import { PageHead } from '@/components/admin/ui';
import { listProducts } from '@/lib/server/admin-queries';
import { requireAdmin } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Tạo đơn' };

export default function Page() {
  return (
    <AdminPage at="don">
      <NewOrder />
    </AdminPage>
  );
}

async function NewOrder() {
  await requireAdmin();
  const products = (await listProducts()).filter((p) => p.status === 'hien');
  return (
    <div className="max-w-5xl">
      <PageHead title="Tạo đơn" />
      <ManualOrder
        options={products.flatMap((p) =>
          p.variants.map((v) => ({
            productId: p.id,
            variantId: v.id,
            label: `${p.name}, ${v.name}`,
            price: p.price,
            stock: v.stock,
          })),
        )}
      />
    </div>
  );
}
