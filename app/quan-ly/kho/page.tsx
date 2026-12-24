import { AdminPage } from '@/components/admin/admin-page';
import type { Metadata } from 'next';
import { MaterialBook } from '@/components/admin/material-book';
import { PageHead } from '@/components/admin/ui';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/server/auth';
import { listMaterials } from '@/lib/services/materials';

export const metadata: Metadata = { title: 'Kho len' };

export default function Page() {
  return (
    <AdminPage at="kho">
      <Materials />
    </AdminPage>
  );
}

async function Materials() {
  await requireAdmin();
  const list = await listMaterials(db);
  return (
    <div className="max-w-6xl">
      <PageHead title="Kho len và phụ liệu" />
      <MaterialBook
        list={list.map(({ id, name, unit, color, stock, lowStock, lastCost }) => ({
          id,
          name,
          unit,
          color,
          stock,
          lowStock,
          lastCost,
        }))}
      />
    </div>
  );
}
