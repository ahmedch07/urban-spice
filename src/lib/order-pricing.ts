/**
 * The one set of price rules for every order: POS and the customer website.
 *
 * The browser sends what was ordered; the price always comes from the catalog
 * (products, pizza flavor × size prices, crusts, toppings), so an edited
 * request cannot change what a customer pays. The POS screens
 * (CustomizationModal, PastaCustomizationModal) and the website menu
 * (components/landing/menu-utils.ts) show prices with these same functions.
 *
 * Pure: no database access, so every rule is unit tested (and it can run in the browser).
 */

/** Pizza price when a flavor has no price listed for a size (same fallback as the POS screen). */
export function pizzaSizeFallbackPrice(sizeCode: string | null | undefined): number {
  if (sizeCode === 'S') return 500;
  if (sizeCode === 'M') return 1000;
  return 1450;
}

/** Price of one pizza topping: dips are flat, everything else depends on the pizza size. */
export function pizzaToppingPrice(toppingName: string, sizeCode: string | null | undefined) {
  if (toppingName.toLowerCase().includes('dip')) return 60;
  switch (sizeCode) {
    case 'S':
      return 70;
    case 'M':
      return 150;
    case 'L':
      return 200;
    case 'XL':
      return 250;
    default:
      return 150;
  }
}

/**
 * The single add-on some non-pizza items offer (pasta, sandwiches, burgers,
 * loaded fries), or null when the item has none.
 */
export function posExtraTopping(product: { name: string; categorySlug: string | null }) {
  const category = product.categorySlug?.toLowerCase() || '';
  const name = product.name.toLowerCase();
  if (category === 'pasta')
    return { name: 'Extra Topping', price: name.includes('(half)') ? 70 : 150 };
  if (category === 'sandwiches') return { name: 'Extra Topping', price: 150 };
  if (category === 'burgers') return { name: 'With Cheese', price: 100 };
  if (name === 'loaded fries') return { name: 'Extra Topping', price: 150 };
  return null;
}

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const TRAILING_OBJECT_ID = /([0-9a-fA-F]{24})$/;

/** A product id from the cart: a plain id, or one at the end of a POS label like `drink-coke-<id>`. */
export function resolveProductId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (OBJECT_ID.test(raw)) return raw;
  return raw.match(TRAILING_OBJECT_ID)?.[1] ?? null;
}

const validId = (raw: string | null | undefined) => (raw && OBJECT_ID.test(raw) ? raw : null);

export interface CatalogProduct {
  id: string;
  name: string;
  basePrice: number;
  isPizza: boolean;
  categorySlug: string | null;
  /** Switched on in Products (the website hides products that are off). */
  active: boolean;
  stock: number;
}

export interface PricingCatalog {
  products: Map<string, CatalogProduct>;
  /** flavor id → name and price per size id */
  flavors: Map<string, { id: string; name: string; prices: Map<string, number> }>;
  sizes: Map<string, { id: string; name: string; code: string }>;
  crusts: Map<string, { id: string; name: string; additionalPrice: number; active: boolean }>;
  /** Every topping on the menu, by id (a short list, loaded whole so names can be matched). */
  toppings: Map<
    string,
    {
      id: string;
      name: string;
      additionalPrice: number;
      /** active and in stock */ available: boolean;
    }
  >;
  /**
   * flavor id → the pizza product of the same name. A pizza is booked (and
   * taken out of stock) under its flavor's product, whatever id the cart sent.
   */
  pizzaProductByFlavor: Map<string, string>;
  /**
   * Only when editing an order: price per unit (toppings included) of the lines
   * already on it, by `itemLabel`. Lets old lines that cannot be found in the
   * catalog any more keep their price; a new line can never borrow one.
   */
  previousUnitPrices?: Map<string, number>;
}

export interface PricingItemInput {
  productId?: string | null;
  flavorId?: string | null;
  sizeId?: string | null;
  crustId?: string | null;
  isPizza?: boolean;
  productName?: string | null;
  flavorName?: string | null;
  sizeName?: string | null;
  crustName?: string | null;
  quantity?: number;
  itemDiscount?: number;
  specialInstructions?: string | null;
  toppings?: Array<{
    toppingId?: string | null;
    name?: string | null;
    toppingName?: string | null;
  }>;
}

export interface PricedTopping {
  toppingId: string | null;
  toppingName: string;
  price: number;
}

export interface PricedItem {
  productId: string | null;
  flavorId: string | null;
  sizeId: string | null;
  crustId: string | null;
  productName: string;
  flavorName: string | null;
  sizeName: string | null;
  crustName: string | null;
  quantity: number;
  /** Price of one unit, toppings included (what the POS shows as "each"). */
  unitPrice: number;
  discount: number;
  /** unitPrice × quantity */
  total: number;
  specialInstructions: string | null;
  toppings: PricedTopping[];
}

/** A cart line or order item that cannot be priced; the message is shown to the cashier or customer. */
export class PricingError extends Error {}

export interface PricingOptions {
  /**
   * Customer website: every product, crust and topping must be switched on
   * (and products and toppings in stock). The POS may still sell items that
   * are switched off, as before.
   */
  onlyAvailable?: boolean;
}

/** Identifies a line by what it is (not its price), to match it with an order's saved lines. */
export function itemLabel(item: {
  productName?: string | null;
  flavorName?: string | null;
  sizeName?: string | null;
}) {
  return [item.productName || '', item.flavorName || '', item.sizeName || ''].join('|');
}

/** A topping by id, or by its exact name (old orders saved some toppings without an id). */
function findTopping(
  catalog: PricingCatalog,
  t: { toppingId?: string | null; name?: string | null; toppingName?: string | null },
) {
  const byId = catalog.toppings.get(validId(t.toppingId) ?? '');
  if (byId) return byId;
  const name = (t.toppingName || t.name || '').trim().toLowerCase();
  if (!name) return null;
  for (const topping of catalog.toppings.values())
    if (topping.name.toLowerCase() === name) return topping;
  return null;
}

const toppingLabel = (t: { name?: string | null; toppingName?: string | null }) =>
  t.toppingName || t.name || 'Extra Topping';

function priceItem(
  raw: PricingItemInput,
  catalog: PricingCatalog,
  { onlyAvailable = false }: PricingOptions,
): PricedItem {
  const quantity = Math.max(1, Math.trunc(Number(raw.quantity) || 1));
  const requestedToppings = raw.toppings ?? [];
  const flavorProductId = catalog.pizzaProductByFlavor.get(validId(raw.flavorId) ?? '');
  const product =
    catalog.products.get(flavorProductId ?? '') ??
    catalog.products.get(resolveProductId(raw.productId) ?? '') ??
    null;
  if (onlyAvailable && !product?.active)
    throw new PricingError(
      product
        ? `${product.name} is no longer available.`
        : 'One or more menu items are no longer available.',
    );
  const isPizza = Boolean(raw.isPizza || raw.flavorId || raw.sizeId || product?.isPizza);
  const fallbackName = raw.productName?.trim() || product?.name || 'Menu Item';

  const common = {
    productName: fallbackName,
    quantity,
    discount: Math.max(0, Number(raw.itemDiscount) || 0),
    specialInstructions: raw.specialInstructions || null,
  };

  if (isPizza) {
    const flavor = catalog.flavors.get(validId(raw.flavorId) ?? '');
    const size = catalog.sizes.get(validId(raw.sizeId) ?? '');
    if (flavor && size) {
      let unitPrice = flavor.prices.get(size.id) ?? pizzaSizeFallbackPrice(size.code);
      const crust = catalog.crusts.get(validId(raw.crustId) ?? '') ?? null;
      if (onlyAvailable && raw.crustId && !crust?.active)
        throw new PricingError('Selected crust is unavailable.');
      if (crust) unitPrice += crust.additionalPrice;
      const toppings = requestedToppings.map((t) => {
        const known = findTopping(catalog, t);
        if (!known) throw new PricingError(`"${toppingLabel(t)}" is not a topping on the menu.`);
        if (onlyAvailable && !known.available)
          throw new PricingError(`${known.name} is not available right now.`);
        return {
          toppingId: known.id,
          toppingName: known.name,
          price: pizzaToppingPrice(known.name, size.code),
        };
      });
      unitPrice += toppings.reduce((sum, t) => sum + t.price, 0);
      return {
        ...common,
        productId: product?.id ?? null,
        flavorId: flavor.id,
        sizeId: size.id,
        crustId: crust?.id ?? null,
        productName: raw.productName?.trim() || flavor.name,
        flavorName: flavor.name,
        sizeName: size.name,
        crustName: crust?.name ?? null,
        unitPrice,
        total: unitPrice * quantity,
        toppings,
      };
    }
  } else if (product) {
    const extra = posExtraTopping(product);
    const toppings = requestedToppings.map((t) => {
      if (extra)
        return {
          toppingId: null,
          toppingName: t.toppingName || t.name || extra.name,
          price: extra.price,
        };
      const known = findTopping(catalog, t);
      if (!known || (onlyAvailable && !known.available))
        throw new PricingError(`${product.name} cannot have "${toppingLabel(t)}".`);
      return { toppingId: known.id, toppingName: known.name, price: known.additionalPrice };
    });
    const unitPrice = product.basePrice + toppings.reduce((sum, t) => sum + t.price, 0);
    return {
      ...common,
      productId: product.id,
      flavorId: null,
      sizeId: null,
      crustId: null,
      flavorName: null,
      sizeName: null,
      crustName: null,
      unitPrice,
      total: unitPrice * quantity,
      toppings,
    };
  }

  // Not in the catalog: only a line already on the order being edited keeps its saved price.
  const previous = catalog.previousUnitPrices?.get(itemLabel(raw));
  if (previous !== undefined) {
    return {
      ...common,
      productId: product?.id ?? null,
      flavorId: validId(raw.flavorId),
      sizeId: validId(raw.sizeId),
      crustId: validId(raw.crustId),
      flavorName: raw.flavorName || null,
      sizeName: raw.sizeName || null,
      crustName: raw.crustName || null,
      unitPrice: previous,
      total: previous * quantity,
      // Kept for the receipt; their cost is already inside the saved unit price.
      toppings: requestedToppings.map((t) => ({
        toppingId: validId(t.toppingId),
        toppingName: toppingLabel(t),
        price: 0,
      })),
    };
  }

  throw new PricingError(
    isPizza
      ? `Choose a flavor and size for ${fallbackName}.`
      : `${fallbackName} is no longer on the menu.`,
  );
}

/** Prices every line from the catalog. Throws PricingError for a line it cannot price. */
export function priceOrderItems(
  items: PricingItemInput[],
  catalog: PricingCatalog,
  options: PricingOptions = {},
): PricedItem[] {
  return items.map((item) => priceItem(item, catalog, options));
}

/**
 * How many of each product an order takes out of stock: every line booked
 * under a product (pizzas under their flavor's product, POS drink labels
 * under the drink they end in).
 */
export function stockedQuantities(priced: PricedItem[]): Map<string, number> {
  const quantities = new Map<string, number>();
  for (const { productId, quantity } of priced) {
    if (productId) quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }
  return quantities;
}

/** Why the order cannot be filled from stock, or null when every product has enough. */
export function stockShortage(
  quantities: Map<string, number>,
  catalog: PricingCatalog,
): string | null {
  for (const [productId, quantity] of quantities) {
    const product = catalog.products.get(productId);
    if (!product || product.stock >= quantity) continue;
    return product.stock > 0
      ? `Only ${product.stock} ${product.name} left in stock.`
      : `${product.name} is out of stock.`;
  }
  return null;
}

/** Catalog ids a set of cart lines refers to, for loading just those documents. */
export function catalogIdsFor(items: PricingItemInput[]) {
  const unique = (values: Array<string | null>) => [
    ...new Set(values.filter((v): v is string => Boolean(v))),
  ];
  return {
    productIds: unique(items.map((i) => resolveProductId(i.productId))),
    flavorIds: unique(items.map((i) => validId(i.flavorId))),
    sizeIds: unique(items.map((i) => validId(i.sizeId))),
    crustIds: unique(items.map((i) => validId(i.crustId))),
  };
}

/** Money totals of a POS order, from its priced lines (same rounding as before). */
export function orderTotals(input: {
  subtotal: number;
  discount?: number;
  discountType?: 'FIXED' | 'PERCENTAGE';
  taxRate?: number;
  deliveryFee?: number;
  orderType?: string;
}) {
  const { subtotal } = input;
  const discountAmount =
    input.discountType === 'PERCENTAGE'
      ? (subtotal * (input.discount || 0)) / 100
      : input.discount || 0;
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const taxAmount = (afterDiscount * (input.taxRate || 0)) / 100;
  const deliveryFee = input.orderType === 'DELIVERY' ? Number(input.deliveryFee || 0) : 0;
  return {
    discountAmount,
    taxAmount,
    deliveryFee,
    grandTotal: Math.round(afterDiscount + taxAmount + deliveryFee),
  };
}
