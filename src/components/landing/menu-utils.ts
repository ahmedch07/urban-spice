import { pizzaSizeFallbackPrice, pizzaToppingPrice, posExtraTopping } from '@/lib/order-pricing';
import type { CartItem, Customer, MenuData, OrderType, PaymentMethod, Product } from './types';

export type PizzaConfiguration = {
  flavorId: string;
  sizeId: string;
  crustId: string;
  toppingIds: string[];
};

export type SuccessOrder = {
  invoiceNo?: string;
  createdAt: string;
  customer: Customer;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  grandTotal: number;
  storeName?: string;
  storeLogo?: string;
};

export type PizzaGroupKey = 'special' | 'stuffer' | 'regular' | 'square' | 'other';

export const emptyPizzaConfiguration: PizzaConfiguration = {
  flavorId: '',
  sizeId: '',
  crustId: '',
  toppingIds: [],
};

export const formatMoney = (value: number) => `Rs. ${Math.round(value).toLocaleString()}`;

export const drinkSequence = ['Coke', 'Sprite', 'Mint', 'Diet', 'Fanta', 'Water'] as const;

export function getDrinkLabel(key: string) {
  return key;
}

export function getDrinkSizeLabel(productName: string, drinkKey: string) {
  const label = getDrinkLabel(drinkKey);
  const cleaned = productName
    .replace(new RegExp(`^${label}`, 'i'), '')
    .replace(/^[\s\-:]+/, '')
    .trim();

  if (cleaned) return cleaned;

  const normalized = productName.toLowerCase();
  if (normalized.includes('250ml') || normalized.includes('can')) return '250ml';
  if (normalized.includes('500ml') || normalized.includes('half')) return '500ml';
  if (normalized.includes('1 ltr') || normalized.includes('1 litre') || normalized.includes('1l'))
    return '1 Ltr';
  if (
    normalized.includes('1.5 ltr') ||
    normalized.includes('1.5 litre') ||
    normalized.includes('large')
  )
    return '1.5 Ltr';
  if (normalized.includes('water') || normalized.includes('small water')) return 'Small Water';
  if (normalized.includes('large water')) return 'Large Water';

  return label;
}

/** The add-on this item offers, priced as at the counter (same rule the server charges). */
export function getPosExtraTopping(product: Product) {
  return (
    posExtraTopping({ name: product.name, categorySlug: product.category?.slug ?? null }) ??
    undefined
  );
}

function getPizzaFlavorOrder(name: string) {
  const normalized = name.toLowerCase();

  if (normalized.includes('special')) return 0;
  if (normalized.includes('stuffer')) return 1;
  if (normalized.includes('regular')) return 2;
  if (normalized.includes('square')) return 3;

  return 4;
}

export function sortPizzaFlavors<T extends { name: string; id: string }>(items: T[]) {
  return [...items].sort((a, b) => {
    const aOrder = getPizzaFlavorOrder(a.name);
    const bOrder = getPizzaFlavorOrder(b.name);

    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.name.localeCompare(b.name);
  });
}

export function getPizzaGroupKey(categoryName?: string | null): PizzaGroupKey {
  const normalized = (categoryName || '').toLowerCase();

  if (normalized.includes('special')) return 'special';
  if (normalized.includes('stuffer')) return 'stuffer';
  if (normalized.includes('square')) return 'square';
  if (normalized.includes('pizza')) return 'regular';

  return 'other';
}

export function getPizzaGroupTitle(group: PizzaGroupKey) {
  switch (group) {
    case 'special':
      return 'SPECIAL PIZZAS';
    case 'stuffer':
      return 'STUFFER PIZZAS';
    case 'regular':
      return 'REGULAR PIZZAS';
    case 'square':
      return 'SQUARE PIZZAS';
    default:
      return 'OTHER PIZZAS';
  }
}

export const categorySequence = [
  { id: 'pizza', name: 'Pizza' },
  { id: 'pasta', name: 'Pasta' },
  { id: 'sandwiches', name: 'Sandwich' },
  { id: 'burgers', name: 'Burger' },
  { id: 'other', name: 'Urban Platter' },
  { id: 'wings', name: 'Wings' },
  { id: 'nuggets', name: 'Nuggets' },
  { id: 'spin-rolls', name: 'Spin Roll' },
  { id: 'fries', name: 'Fries' },
  { id: 'dips', name: 'Dips' },
  { id: 'beverages', name: 'Drinks' },
] as const;

export function getCategoryBucket(categoryName?: string | null): string {
  const normalizedName = (categoryName || '').toLowerCase();

  if (normalizedName.includes('pizza')) return 'pizza';
  if (normalizedName.includes('pasta')) return 'pasta';
  if (normalizedName.includes('platter')) return 'other';
  if (normalizedName.includes('burger')) return 'burgers';
  if (normalizedName.includes('sandwich')) return 'sandwiches';
  if (normalizedName.includes('fries')) return 'fries';
  if (normalizedName.includes('spin')) return 'spin-rolls';
  if (normalizedName.includes('wing')) return 'wings';
  if (normalizedName.includes('nugget')) return 'nuggets';
  if (normalizedName.includes('dip') || normalizedName.includes('sauce')) return 'dips';
  if (
    normalizedName.includes('beverage') ||
    normalizedName.includes('drink') ||
    normalizedName.includes('water')
  )
    return 'beverages';

  return 'other';
}

export function normalizeMenu(data: Partial<MenuData>): MenuData {
  return {
    categories: Array.isArray(data.categories) ? data.categories : [],
    products: Array.isArray(data.products) ? data.products : [],
    flavors: Array.isArray(data.flavors) ? data.flavors : [],
    sizes: Array.isArray(data.sizes) ? data.sizes : [],
    crusts: Array.isArray(data.crusts) ? data.crusts : [],
    toppings: Array.isArray(data.toppings) ? data.toppings : [],
    settings: data.settings && typeof data.settings === 'object' ? data.settings : {},
  };
}

/** Pizza products borrow the image/description of the matching flavour when they have none. */
export function withFlavorDetails(product: Product, menu?: MenuData): Product {
  if (!product.isPizza) return product;
  const flavor = menu?.flavors.find(
    (item) => item.name.toLowerCase() === product.name.toLowerCase(),
  );

  return {
    ...product,
    image: product.image || flavor?.image,
    description: product.description || flavor?.description,
  };
}

export function filterMenuProducts(
  menu: MenuData | undefined,
  searchQuery: string,
  selectedCategory: string,
): Product[] {
  const query = searchQuery.trim().toLowerCase();
  const selectedBucket = selectedCategory === 'all' ? 'all' : selectedCategory;

  return [...(menu?.products ?? [])]
    .map((product) => withFlavorDetails(product, menu))
    .filter((product) => {
      const productBucket = getCategoryBucket(product.category?.name || '');
      const categoryMatches = selectedBucket === 'all' || productBucket === selectedBucket;

      if (!categoryMatches) return false;

      if (!query) return true;

      return [product.name, product.description, product.category?.name]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(query));
    })
    .sort((a, b) => {
      const aBucket = getCategoryBucket(a.category?.name || '');
      const bBucket = getCategoryBucket(b.category?.name || '');
      const aOrder = categorySequence.findIndex((item) => item.id === aBucket);
      const bOrder = categorySequence.findIndex((item) => item.id === bBucket);

      if (aOrder !== bOrder) {
        return (
          (aOrder === -1 ? Number.MAX_SAFE_INTEGER : aOrder) -
          (bOrder === -1 ? Number.MAX_SAFE_INTEGER : bOrder)
        );
      }

      return a.name.localeCompare(b.name);
    });
}

export function groupPizzas(menu: MenuData | undefined): Record<PizzaGroupKey, Product[]> {
  const grouped: Record<PizzaGroupKey, Product[]> = {
    special: [],
    stuffer: [],
    regular: [],
    square: [],
    other: [],
  };

  const seen = new Set<string>();

  for (const rawProduct of menu?.products ?? []) {
    const product = withFlavorDetails(rawProduct, menu);
    if (!product.isPizza) continue;
    if (seen.has(product.id)) continue;
    seen.add(product.id);

    const group = getPizzaGroupKey(product.category?.name || '');
    grouped[group].push(product);
  }

  for (const group of Object.keys(grouped) as Array<keyof typeof grouped>) {
    grouped[group].sort((a, b) => a.name.localeCompare(b.name));
  }

  return grouped;
}

export function groupDrinks(menu: MenuData | undefined) {
  const beverages = (menu?.products ?? [])
    .filter((product) => {
      const categoryText = `${product.name} ${product.category?.name || ''}`.toLowerCase();
      return (
        !product.isPizza &&
        (getCategoryBucket(product.category?.name || '') === 'beverages' ||
          /(drink|beverage|water|coke|sprite|mint|diet|fanta|cola)/.test(categoryText))
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const waterProducts = beverages.filter((product) => /water|aqua|mineral/i.test(product.name));
  const softDrinkSizes = beverages.filter((product) => !/water|aqua|mineral/i.test(product.name));

  return drinkSequence.map((key) => ({
    key,
    label: getDrinkLabel(key),
    // This matches the POS: every soft-drink brand has the same available sizes.
    products: key === 'Water' ? waterProducts : softDrinkSizes,
  }));
}

/**
 * Price of a configured cart line (pizza flavour/size/crust/toppings or base
 * price + optional extra), by the rules in lib/order-pricing.ts that the server
 * charges with, so the cart total matches the bill.
 */
export function getConfiguredPrice(
  menu: MenuData,
  product: Product,
  configuration: PizzaConfiguration,
  extraToppingPrice = 0,
) {
  if (!product.isPizza) return product.basePrice + extraToppingPrice;
  const flavor = menu.flavors.find((item) => item.id === configuration.flavorId);
  const sizeCode = menu.sizes.find((item) => item.id === configuration.sizeId)?.code;
  const flavorPrice =
    flavor?.flavorPrices.find((item) => item.sizeId === configuration.sizeId)?.price ??
    pizzaSizeFallbackPrice(sizeCode);
  const crustPrice =
    menu.crusts.find((item) => item.id === configuration.crustId)?.additionalPrice || 0;
  const toppingsPrice = configuration.toppingIds.reduce((total, toppingId) => {
    const topping = menu.toppings.find((item) => item.id === toppingId);
    return total + (topping ? pizzaToppingPrice(topping.name, sizeCode) : 0);
  }, 0);
  return flavorPrice + crustPrice + toppingsPrice;
}
