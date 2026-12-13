import type { MetadataRoute } from 'next';
import { SITE_NAME, SITE_TAGLINE, THEME_COLOR } from '@/lib/site';

/** Lets customers add the menu to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — Order Online`,
    short_name: SITE_NAME,
    description: SITE_TAGLINE,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fffaf5',
    theme_color: THEME_COLOR,
    categories: ['food', 'shopping'],
    icons: [{ src: '/logo.png', sizes: '1024x1024', type: 'image/jpeg', purpose: 'any' }],
  };
}
