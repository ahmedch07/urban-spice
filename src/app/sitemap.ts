import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

/** The customer menu is the only public page; staff screens are private. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: getSiteUrl().toString(),
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
  ];
}
