/**
 * Public address of the site, used for canonical URLs, the sitemap and
 * social previews. Set NEXT_PUBLIC_SITE_URL to the real domain in production;
 * on Vercel the production domain is used when it is not set.
 */
export function getSiteUrl(): URL {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000');
  return new URL(configured);
}

export const SITE_NAME = 'Urban Spice';
export const SITE_TAGLINE = 'Ultimate Taste In Every Bite';
export const THEME_COLOR = '#4a0a18';

/** Staff screens: kept out of search results by robots.txt and X-Robots-Tag. */
export const PRIVATE_PATHS = [
  '/admin',
  '/cashier',
  '/login',
  '/pos',
  '/orders',
  '/kitchen',
  '/riders',
  '/customers',
  '/dashboard',
  '/products',
  '/pizza-management',
  '/inventory',
  '/reports',
  '/employees',
  '/settings',
  '/audit-logs',
];
