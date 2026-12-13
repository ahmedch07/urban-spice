import type { Metadata } from 'next';
import { cache } from 'react';
import { Landing } from '@/components/landing/landing';
import { getPublicMenu } from '@/lib/public-menu';
import {
  buildDescription,
  buildRestaurantJsonLd,
  cityFromAddress,
  getStoreProfile,
  serializeJsonLd,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

/** One database read per request, shared by the metadata and the page. */
const loadMenu = cache(() => getPublicMenu().catch(() => undefined));

export async function generateMetadata(): Promise<Metadata> {
  const [profile, menu] = await Promise.all([getStoreProfile(), loadMenu()]);
  const city = cityFromAddress(profile.address);
  const title = `${profile.name}${city ? ` ${city}` : ''} — Pizza, Burgers & Wings | Order Online`;
  const description = buildDescription(profile, menu);

  return {
    title: { absolute: title },
    description,
    keywords: [
      profile.name,
      'pizza',
      'burgers',
      'wings',
      'pasta',
      'fast food',
      'food delivery',
      'order online',
      ...(city
        ? [`pizza ${city}`, `food delivery ${city}`, `restaurant ${city}`, `fast food ${city}`]
        : []),
    ],
    alternates: { canonical: '/' },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    openGraph: {
      type: 'website',
      url: '/',
      siteName: profile.name,
      title,
      description,
      locale: 'en_PK',
    },
    twitter: { card: 'summary_large_image', title, description },
    category: 'food',
  };
}

export default async function Page() {
  const [profile, initialMenu] = await Promise.all([getStoreProfile(), loadMenu()]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(buildRestaurantJsonLd(profile, initialMenu)),
        }}
      />
      <Landing initialMenu={initialMenu} />
    </>
  );
}
