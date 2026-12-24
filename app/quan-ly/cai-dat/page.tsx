import { AdminPage } from '@/components/admin/admin-page';
import type { Metadata } from 'next';
import { SettingsForm } from '@/components/admin/settings-form';
import { PageHead } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/server/auth';
import { getSettings } from '@/lib/server/catalog';

export const metadata: Metadata = { title: 'Cài đặt' };

export default function Page() {
  return (
    <AdminPage at="cai-dat">
      <SettingsPage />
    </AdminPage>
  );
}

async function SettingsPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl">
      <PageHead title="Cài đặt shop" />
      <SettingsForm s={await getSettings()} />
    </div>
  );
}
