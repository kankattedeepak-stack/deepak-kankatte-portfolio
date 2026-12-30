import type { MetadataRoute } from 'next';
import { origin } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  // Let crawlers see the noindex directives on the PDF and private Studio.
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: origin + '/sitemap.xml',
  };
}
