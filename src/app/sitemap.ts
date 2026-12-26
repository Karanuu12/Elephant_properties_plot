import type { MetadataRoute } from 'next';
import { AMENITIES, PLOTS } from '@/config/project';
import { SITE_URL } from '@/lib/siteUrl';

export const dynamic = 'force-static';
export default function sitemap(): MetadataRoute.Sitemap {
  return SITE_URL ? ['', ...PLOTS.map((p) => `/plot/${p.plotNumber}`), ...AMENITIES.map((a) => `/amenity/${a.id}`)].map((path) => ({ url: SITE_URL + path })) : [];
}
