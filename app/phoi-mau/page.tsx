import type { Metadata } from 'next';
import { Shell } from '@/components/shop/shell';
import { Studio } from '@/components/three/studio';
import { getCatalog } from '@/lib/server/catalog';

export const metadata: Metadata = {
  title: 'Phối màu 3D',
  description:
    'Chọn mẫu, đổi 24 màu len cho từng chi tiết, xem móc từng mũi rồi đặt shop móc đúng bản phối của bạn.',
  alternates: { canonical: '/phoi-mau' },
};

export default async function StudioPage() {
  const items = (await getCatalog()).flatMap((p) =>
    p.model && p.allowCustom
      ? {
          id: p.id,
          slug: p.slug,
          name: p.name,
          model: p.model,
          ground: p.ground,
          price: p.price + p.customFee,
          leadDays: p.leadDays,
          image: p.variants[0].image,
          colors: p.variants[0].colors,
        }
      : [],
  );
  return (
    <Shell bare ground={items[0]?.ground}>
      {items.length ? (
        <Studio items={items} />
      ) : (
        <div className="wrap max-w-2xl py-20">
          <h1 className="display text-4xl">Xưởng phối màu đang nghỉ</h1>
          <p className="mt-4 text-lg">
            Hiện chưa có món nào nhận phối màu riêng. Bạn ghé lại sau nhé.
          </p>
        </div>
      )}
    </Shell>
  );
}
