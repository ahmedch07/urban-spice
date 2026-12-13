import { cache } from 'react';
import { collection } from '@/lib/db';
import type { MenuData } from '@/components/landing/types';
import { categorySequence, getCategoryBucket } from '@/components/landing/menu-utils';
import { getSiteUrl, SITE_NAME } from '@/lib/site';

export type StoreProfile = {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  openingTime?: string;
  closingTime?: string;
  logo: string;
};

const PROFILE_KEYS = [
  'storeName',
  'storePhone',
  'storeEmail',
  'storeAddress',
  'openingTime',
  'closingTime',
  'storeLogo',
];

/** Store details from settings, read once per request. */
export const getStoreProfile = cache(async (): Promise<StoreProfile> => {
  const fallback: StoreProfile = { name: SITE_NAME, logo: '/logo.png' };
  try {
    const rows = await (
      await collection('StoreSetting')
    )
      .find({ key: { $in: PROFILE_KEYS } }, { projection: { _id: 0, key: 1, value: 1 } })
      .toArray();
    const s = Object.fromEntries(rows.map((row) => [row.key, String(row.value ?? '').trim()]));
    return {
      name: s.storeName || fallback.name,
      phone: s.storePhone || undefined,
      email: s.storeEmail || undefined,
      address: s.storeAddress || undefined,
      openingTime: s.openingTime || undefined,
      closingTime: s.closingTime || undefined,
      logo: s.storeLogo || fallback.logo,
    };
  } catch {
    return fallback;
  }
});

/** "Millat Town, Faisalabad" → "Faisalabad": the last part of the address. */
export function cityFromAddress(address?: string): string | undefined {
  const parts = address
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return parts && parts.length > 1 ? parts[parts.length - 1] : undefined;
}

/** "0300-5225898" → "+923005225898". */
export function toInternationalPhone(phone?: string): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return undefined;
  if (phone.trim().startsWith('+')) return `+${digits}`;
  return digits.startsWith('0') ? `+92${digits.slice(1)}` : `+${digits}`;
}

/** "11:00 AM" → "11:00", "02:00 AM" → "02:00", "9 PM" → "21:00". */
export function to24Hour(time?: string): string | undefined {
  const match = time?.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp][Mm])?$/);
  if (!match) return undefined;
  let hours = Number(match[1]);
  const minutes = match[2] ?? '00';
  const meridiem = match[3]?.toUpperCase();
  if (hours > 23 || Number(minutes) > 59) return undefined;
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

const absolute = (path: string) => new URL(path, getSiteUrl()).toString();

/** Categories that have products, in menu order. */
export function menuSectionsOf(menu?: MenuData) {
  const products = menu?.products ?? [];
  return categorySequence
    .map((category) => ({
      ...category,
      products: products.filter(
        (product) => getCategoryBucket(product.category?.name || '') === category.id,
      ),
    }))
    .filter((section) => section.products.length > 0);
}

/** How each menu category reads in a sentence, in the order to mention them. */
const DISH_WORDS: Array<[string, string]> = [
  ['pizza', 'pizza'],
  ['burgers', 'burgers'],
  ['wings', 'wings'],
  ['pasta', 'pasta'],
  ['sandwiches', 'sandwiches'],
  ['spin-rolls', 'rolls'],
  ['nuggets', 'nuggets'],
  ['fries', 'fries'],
];

/** schema.org servesCuisine: kinds of food, not menu headings like "Dips". */
const CUISINES: Record<string, string> = {
  pizza: 'Pizza',
  pasta: 'Italian',
  burgers: 'Burgers',
  sandwiches: 'Fast Food',
  wings: 'Fast Food',
  nuggets: 'Fast Food',
  fries: 'Fast Food',
  'spin-rolls': 'Fast Food',
};

/** One-line description for search results, built from what the store sells. */
export function buildDescription(profile: StoreProfile, menu?: MenuData): string {
  const present = new Set<string>(menuSectionsOf(menu).map((section) => section.id));
  const words = DISH_WORDS.filter(([id]) => present.has(id))
    .map(([, word]) => word)
    .slice(0, 4);
  const sells = words.length ? `${words.join(', ')} and more` : 'pizza, burgers and more';
  const city = cityFromAddress(profile.address);
  const where = city ? ` in ${city}` : '';
  return `Order ${sells} online from ${profile.name}${where}. Freshly made, for delivery or takeaway${
    profile.phone ? `. Call ${profile.phone}` : ''
  }.`;
}

/**
 * schema.org Restaurant with its menu, so search engines can show the
 * address, phone, hours and dishes. Only facts from the database are used.
 */
export function buildRestaurantJsonLd(profile: StoreProfile, menu?: MenuData) {
  const siteUrl = getSiteUrl().toString();
  const sections = menuSectionsOf(menu);
  const prices = (menu?.products ?? []).map((p) => p.basePrice).filter((p) => p > 0);
  const opens = to24Hour(profile.openingTime);
  const closes = to24Hour(profile.closingTime);
  const city = cityFromAddress(profile.address);
  const street = city ? profile.address?.slice(0, profile.address.lastIndexOf(',')).trim() : null;

  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${siteUrl}#restaurant`,
    name: profile.name,
    url: siteUrl,
    logo: absolute(profile.logo),
    image: absolute('/opengraph-image'),
    description: buildDescription(profile, menu),
    ...(profile.phone && { telephone: toInternationalPhone(profile.phone) }),
    ...(profile.email && { email: profile.email }),
    ...(profile.address && {
      address: {
        '@type': 'PostalAddress',
        streetAddress: street || profile.address,
        ...(city && { addressLocality: city }),
        addressCountry: 'PK',
      },
    }),
    ...(opens &&
      closes && {
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: [
              'Monday',
              'Tuesday',
              'Wednesday',
              'Thursday',
              'Friday',
              'Saturday',
              'Sunday',
            ],
            opens,
            closes,
          },
        ],
      }),
    servesCuisine: [...new Set(sections.map((section) => CUISINES[section.id]).filter(Boolean))],
    ...(prices.length && {
      priceRange: `Rs. ${Math.min(...prices).toLocaleString('en-PK')} – Rs. ${Math.max(...prices).toLocaleString('en-PK')}`,
    }),
    currenciesAccepted: 'PKR',
    paymentAccepted: 'Cash',
    hasMenu: {
      '@type': 'Menu',
      name: `${profile.name} Menu`,
      url: siteUrl,
      inLanguage: 'en',
      hasMenuSection: sections.map((section) => ({
        '@type': 'MenuSection',
        name: section.name,
        hasMenuItem: section.products.map((product) => ({
          '@type': 'MenuItem',
          name: product.name,
          ...(product.description && { description: product.description }),
          ...(product.image && { image: absolute(product.image) }),
          ...(product.basePrice > 0 && {
            offers: {
              '@type': 'Offer',
              price: product.basePrice,
              priceCurrency: 'PKR',
              availability: 'https://schema.org/InStock',
            },
          }),
        })),
      })),
    },
  };
}

/** JSON for a <script type="application/ld+json">, safe against "</script>". */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
