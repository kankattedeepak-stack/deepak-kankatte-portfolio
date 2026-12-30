import { showcase } from '@/lib/showcase';
import { origin as base } from '@/lib/seo';
import { snapshot } from '@/lib/store';
import type { MetadataRoute } from 'next';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await snapshot();
  return [
    { url: base + '/' },
    ...showcase.map((r) => ({ url: base + '/projects/' + r.name })),
    ...Array.from(new Set(data.entries.map((e) => e.date)), (d) => ({ url: base + '/log/' + d })),
  ];
}
