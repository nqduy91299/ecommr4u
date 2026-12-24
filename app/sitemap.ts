import type { MetadataRoute } from 'next';
import { getCatalog } from '@/lib/server/catalog';
import { SITE_URL } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const all = await getCatalog();
  return [
    ...['', '/cua-hang', '/phoi-mau', '/khach-ke'].map((p) => ({ url: `${SITE_URL}${p}` })),
    ...all.map((p) => ({
      url: `${SITE_URL}/cua-hang/${p.slug}`,
      images: p.variants.flatMap((v) => (v.image ? [`${SITE_URL}${v.image}`] : [])),
    })),
  ];
}
