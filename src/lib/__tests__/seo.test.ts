import { describe, expect, it } from 'vitest';
import type { MenuData } from '@/components/landing/types';
import {
  buildDescription,
  buildRestaurantJsonLd,
  cityFromAddress,
  serializeJsonLd,
  to24Hour,
  toInternationalPhone,
} from '@/lib/seo';

const product = (name: string, category: string, basePrice = 500) => ({
  id: name,
  name,
  basePrice,
  isPizza: false,
  categoryId: category,
  category: { name: category },
});

const menu = {
  categories: [],
  products: [
    product('Fajita', 'Pizza'),
    product('Zinger', 'Burgers', 650),
    product('Ketchup', 'Dips', 50),
  ],
  flavors: [],
  sizes: [],
  crusts: [],
  toppings: [],
  settings: {},
} as MenuData;

const profile = {
  name: 'Urban Spice',
  phone: '0300-5225898',
  address: '180 F, Millat Town, Faisalabad',
  openingTime: '11:00 AM',
  closingTime: '02:00 AM',
  logo: '/logo.png',
};

describe('seo helpers', () => {
  it('converts 12-hour times', () => {
    expect(to24Hour('11:00 AM')).toBe('11:00');
    expect(to24Hour('02:00 AM')).toBe('02:00');
    expect(to24Hour('12:30 AM')).toBe('00:30');
    expect(to24Hour('9 PM')).toBe('21:00');
    expect(to24Hour('late')).toBeUndefined();
  });

  it('formats Pakistani numbers internationally', () => {
    expect(toInternationalPhone('0300-5225898')).toBe('+923005225898');
    expect(toInternationalPhone('+92 300 5225898')).toBe('+923005225898');
    expect(toInternationalPhone('')).toBeUndefined();
  });

  it('takes the city from the end of the address', () => {
    expect(cityFromAddress('180 F, Millat Town, Faisalabad')).toBe('Faisalabad');
    expect(cityFromAddress('Faisalabad')).toBeUndefined();
  });

  it('describes only what is on the menu', () => {
    expect(buildDescription(profile, menu)).toBe(
      'Order pizza, burgers and more online from Urban Spice in Faisalabad. Freshly made, for delivery or takeaway. Call 0300-5225898.',
    );
  });

  it('builds a Restaurant with address, hours and menu', () => {
    const data = buildRestaurantJsonLd(profile, menu);
    expect(data['@type']).toBe('Restaurant');
    expect(data.telephone).toBe('+923005225898');
    expect(data.address).toMatchObject({
      streetAddress: '180 F, Millat Town',
      addressLocality: 'Faisalabad',
    });
    expect(data.openingHoursSpecification?.[0]).toMatchObject({ opens: '11:00', closes: '02:00' });
    expect(data.servesCuisine).toEqual(['Pizza', 'Burgers']);
    expect(data.priceRange).toBe('Rs. 50 – Rs. 650');
    expect(data.hasMenu.hasMenuSection.map((s) => s.name)).toEqual(['Pizza', 'Burger', 'Dips']);
  });

  it('escapes "<" so data cannot close the script tag', () => {
    expect(serializeJsonLd({ name: '</script><script>alert(1)' })).not.toContain('<');
  });
});
