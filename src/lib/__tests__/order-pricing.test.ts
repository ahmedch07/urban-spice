import { describe, expect, it } from 'vitest';
import {
  catalogIdsFor,
  itemLabel,
  orderTotals,
  pizzaSizeFallbackPrice,
  pizzaToppingPrice,
  posExtraTopping,
  priceOrderItems,
  PricingError,
  resolveProductId,
  stockedQuantities,
  type CatalogProduct,
  type PricingCatalog,
} from '../order-pricing';

// 24-hex ids, as MongoDB ObjectIds are sent from the POS.
const id = (n: number) => n.toString(16).padStart(24, '0');
const PIZZA_PRODUCT = id(1);
const PASTA_HALF = id(2);
const PASTA_FULL = id(3);
const BURGER = id(4);
const COKE_15 = id(5);
const SANDWICH = id(6);
const LOADED_FRIES = id(7);
const MALAI_BOTI = id(20);
const LARGE = id(30);
const SMALL = id(31);
const MEDIUM = id(32);
const TOP_LARGE = id(40);
const DIP = id(41);
const STUFFED_CRUST = id(50);

function catalog(overrides: Partial<PricingCatalog> = {}): PricingCatalog {
  const product = (
    pid: string,
    name: string,
    basePrice: number,
    categorySlug: string | null,
  ): [string, CatalogProduct] => [
    pid,
    { id: pid, name, basePrice, isPizza: false, categorySlug, active: true, stock: 50 },
  ];
  return {
    products: new Map<string, CatalogProduct>([
      [
        PIZZA_PRODUCT,
        {
          id: PIZZA_PRODUCT,
          name: 'Malai Boti',
          basePrice: 0,
          isPizza: true,
          categorySlug: 'pizza',
          active: true,
          stock: 50,
        },
      ],
      product(PASTA_HALF, 'Creamy Pasta (Half)', 520, 'pasta'),
      product(PASTA_FULL, 'Creamy Pasta (Full)', 900, 'pasta'),
      product(BURGER, 'Zinger Burger', 650, 'burgers'),
      product(COKE_15, 'Bottle 1.5 Ltr', 220, 'beverages'),
      product(SANDWICH, 'Grilled Sandwich (with Fries)', 900, 'sandwiches'),
      product(LOADED_FRIES, 'Loaded Fries', 700, 'sides'),
    ]),
    flavors: new Map([
      [
        MALAI_BOTI,
        {
          id: MALAI_BOTI,
          name: 'Malai Boti',
          prices: new Map([
            [LARGE, 1450],
            [SMALL, 600],
          ]),
        },
      ],
    ]),
    sizes: new Map([
      [LARGE, { id: LARGE, name: 'Large (13")', code: 'L' }],
      [SMALL, { id: SMALL, name: 'Small (7")', code: 'S' }],
      [MEDIUM, { id: MEDIUM, name: 'Medium (10")', code: 'M' }],
    ]),
    crusts: new Map([
      [STUFFED_CRUST, { id: STUFFED_CRUST, name: 'Stuffed', additionalPrice: 300, active: true }],
    ]),
    toppings: new Map([
      [
        TOP_LARGE,
        { id: TOP_LARGE, name: 'Extra Topping Large', additionalPrice: 200, available: true },
      ],
      [DIP, { id: DIP, name: 'Dip Sauce', additionalPrice: 60, available: true }],
    ]),
    pizzaProductByFlavor: new Map([[MALAI_BOTI, PIZZA_PRODUCT]]),
    ...overrides,
  };
}

describe('price rules', () => {
  it('prices pizza toppings by size, dips flat', () => {
    expect(
      ['S', 'M', 'L', 'XL', undefined].map((c) => pizzaToppingPrice('Extra Topping', c)),
    ).toEqual([70, 150, 200, 250, 150]);
    expect(pizzaToppingPrice('Dip Sauce', 'XL')).toBe(60);
  });

  it('falls back to a price per size when a flavor has none listed', () => {
    expect([
      pizzaSizeFallbackPrice('S'),
      pizzaSizeFallbackPrice('M'),
      pizzaSizeFallbackPrice('L'),
    ]).toEqual([500, 1000, 1450]);
  });

  it('knows which items have an add-on and what it costs', () => {
    expect(posExtraTopping({ name: 'Creamy Pasta (Half)', categorySlug: 'pasta' })?.price).toBe(70);
    expect(posExtraTopping({ name: 'Creamy Pasta (Full)', categorySlug: 'pasta' })?.price).toBe(
      150,
    );
    expect(posExtraTopping({ name: 'Zinger', categorySlug: 'burgers' })).toEqual({
      name: 'With Cheese',
      price: 100,
    });
    expect(posExtraTopping({ name: 'Club', categorySlug: 'sandwiches' })?.price).toBe(150);
    expect(posExtraTopping({ name: 'Loaded Fries', categorySlug: 'sides' })?.price).toBe(150);
    expect(posExtraTopping({ name: 'Coke', categorySlug: 'beverages' })).toBeNull();
  });

  it('reads the product id out of POS drink labels', () => {
    expect(resolveProductId(COKE_15)).toBe(COKE_15);
    expect(resolveProductId(`drink-coke-${COKE_15}`)).toBe(COKE_15);
    expect(resolveProductId('custom-pizza')).toBeNull();
    expect(resolveProductId('')).toBeNull();
  });
});

describe('priceOrderItems', () => {
  it('ignores the price the browser sends', () => {
    const [item] = priceOrderItems(
      [
        {
          productId: PASTA_FULL,
          productName: 'Creamy Pasta (Full)',
          quantity: 2,
          unitPrice: 1,
        } as never,
      ],
      catalog(),
    );
    expect(item.unitPrice).toBe(900);
    expect(item.total).toBe(1800);
  });

  it('counts a topping once (regression: INV-000052 was charged Rs 2,070 for Rs 1,870)', () => {
    const items = priceOrderItems(
      [
        {
          productId: MALAI_BOTI, // the POS sends the flavor id here
          isPizza: true,
          flavorId: MALAI_BOTI,
          sizeId: LARGE,
          productName: 'Urban Special Pizza - Malai Boti',
          quantity: 1,
          toppings: [{ toppingId: TOP_LARGE, name: 'Extra Topping Large' }],
        },
        { productId: `drink-coke-${COKE_15}`, productName: 'Coke - Bottle 1.5 Ltr', quantity: 1 },
      ],
      catalog(),
    );
    expect(items.map((i) => i.total)).toEqual([1650, 220]);
    expect(items.reduce((sum, i) => sum + i.total, 0)).toBe(1870);
  });

  it("books pizzas under their flavor's product and links drinks to their product", () => {
    const [pizza, drink] = priceOrderItems(
      [
        { productId: MALAI_BOTI, isPizza: true, flavorId: MALAI_BOTI, sizeId: SMALL },
        { productId: `drink-coke-${COKE_15}`, productName: 'Coke - Bottle 1.5 Ltr' },
      ],
      catalog(),
    );
    expect(pizza.productId).toBe(PIZZA_PRODUCT);
    expect(pizza.unitPrice).toBe(600);
    expect(drink.productId).toBe(COKE_15);
    expect(drink.productName).toBe('Coke - Bottle 1.5 Ltr');
  });

  it('never books a pizza under another product when its flavor has none', () => {
    const [pizza] = priceOrderItems(
      [{ productId: MALAI_BOTI, isPizza: true, flavorId: MALAI_BOTI, sizeId: SMALL }],
      catalog({ pizzaProductByFlavor: new Map() }),
    );
    expect(pizza.productId).toBeNull();
    expect(pizza.unitPrice).toBe(600);
  });

  it('takes every booked line out of stock, pizzas included', () => {
    const priced = priceOrderItems(
      [
        { productId: MALAI_BOTI, isPizza: true, flavorId: MALAI_BOTI, sizeId: SMALL, quantity: 2 },
        { productId: 'custom-pizza', isPizza: true, flavorId: MALAI_BOTI, sizeId: LARGE },
        { productId: `drink-coke-${COKE_15}`, productName: 'Coke - Bottle 1.5 Ltr' },
        { productId: COKE_15, quantity: 2 },
      ],
      catalog(),
    );
    expect(stockedQuantities(priced)).toEqual(
      new Map([
        [PIZZA_PRODUCT, 3],
        [COKE_15, 3],
      ]),
    );
  });

  it('adds the crust and prices toppings for the chosen size', () => {
    const [item] = priceOrderItems(
      [
        {
          isPizza: true,
          flavorId: MALAI_BOTI,
          sizeId: SMALL,
          crustId: STUFFED_CRUST,
          toppings: [{ toppingId: TOP_LARGE }, { toppingId: DIP }],
        },
      ],
      catalog(),
    );
    // 600 small + 300 crust + 70 small topping + 60 dip
    expect(item.unitPrice).toBe(1030);
    expect(item.toppings.map((t) => t.price)).toEqual([70, 60]);
  });

  it('uses the size fallback when a flavor has no price for the size', () => {
    const [item] = priceOrderItems(
      [{ isPizza: true, flavorId: MALAI_BOTI, sizeId: MEDIUM }],
      catalog(),
    );
    expect(item.unitPrice).toBe(1000);
  });

  it('matches toppings saved without an id by their exact name', () => {
    const [item] = priceOrderItems(
      [
        {
          isPizza: true,
          flavorId: MALAI_BOTI,
          sizeId: LARGE,
          toppings: [{ toppingId: '', name: 'dip sauce' }],
        },
      ],
      catalog(),
    );
    expect(item.toppings[0]).toEqual({ toppingId: DIP, toppingName: 'Dip Sauce', price: 60 });
  });

  it('refuses a made-up topping instead of trusting its name', () => {
    expect(() =>
      priceOrderItems(
        [
          {
            isPizza: true,
            flavorId: MALAI_BOTI,
            sizeId: LARGE,
            toppings: [{ name: 'Free dip deluxe' }],
          },
        ],
        catalog(),
      ),
    ).toThrow(PricingError);
  });

  it('prices each add-on by the item it is on, whatever name was sent', () => {
    const [half, burger, sandwich, fries] = priceOrderItems(
      [
        {
          productId: PASTA_HALF,
          toppings: [{ toppingId: 'extra-topping', name: 'Extra Topping' }],
        },
        { productId: BURGER, toppings: [{ toppingId: 'extra-topping', name: 'With Cheese' }] },
        { productId: SANDWICH, toppings: [{ toppingId: 'extra-topping', name: 'Extra Topping' }] },
        { productId: LOADED_FRIES, toppings: [{ toppingId: 'extra-topping' }] },
      ],
      catalog(),
    );
    expect([half.unitPrice, burger.unitPrice, sandwich.unitPrice, fries.unitPrice]).toEqual([
      590, 750, 1050, 850,
    ]);
    expect(burger.toppings[0].toppingName).toBe('With Cheese');
  });

  it('refuses toppings on items that have none', () => {
    expect(() =>
      priceOrderItems([{ productId: COKE_15, toppings: [{ name: 'Extra Topping' }] }], catalog()),
    ).toThrow(/cannot have/);
  });

  it('refuses items that are not on the menu', () => {
    expect(() =>
      priceOrderItems([{ productId: id(999), productName: 'Ghost Burger' }], catalog()),
    ).toThrow('Ghost Burger is no longer on the menu.');
    expect(() => priceOrderItems([{ isPizza: true, productName: 'Pizza' }], catalog())).toThrow(
      'Choose a flavor and size for Pizza.',
    );
  });

  it('lets a line already on the edited order keep its saved price, and nothing else', () => {
    const legacy = { productId: '', productName: 'Coke - Bottle 1 Ltr', quantity: 3 };
    const withHistory = catalog({ previousUnitPrices: new Map([[itemLabel(legacy), 160]]) });
    const [item] = priceOrderItems([legacy], withHistory);
    expect(item.unitPrice).toBe(160);
    expect(item.total).toBe(480);
    expect(() =>
      priceOrderItems([{ ...legacy, productName: 'Coke - Bottle 2 Ltr' }], withHistory),
    ).toThrow(PricingError);
  });

  it('never lets quantity go below one or be fractional', () => {
    const [item] = priceOrderItems([{ productId: COKE_15, quantity: 2.7 }], catalog());
    expect(item.quantity).toBe(2);
    const [zero] = priceOrderItems([{ productId: COKE_15, quantity: 0 }], catalog());
    expect(zero.quantity).toBe(1);
  });
});

describe('catalogIdsFor', () => {
  it('collects only real ids, including ones inside drink labels', () => {
    expect(
      catalogIdsFor([
        { productId: `drink-coke-${COKE_15}`, flavorId: 'nope', sizeId: LARGE },
        { productId: COKE_15, crustId: STUFFED_CRUST },
      ]),
    ).toEqual({
      productIds: [COKE_15],
      flavorIds: [],
      sizeIds: [LARGE],
      crustIds: [STUFFED_CRUST],
    });
  });
});

describe('orderTotals', () => {
  it('applies a percentage discount, then tax, then the delivery fee', () => {
    expect(
      orderTotals({
        subtotal: 2000,
        discount: 10,
        discountType: 'PERCENTAGE',
        taxRate: 5,
        deliveryFee: 100,
        orderType: 'DELIVERY',
      }),
    ).toEqual({ discountAmount: 200, taxAmount: 90, deliveryFee: 100, grandTotal: 1990 });
  });

  it('charges delivery only on delivery orders and never goes below zero', () => {
    expect(
      orderTotals({ subtotal: 500, discount: 800, deliveryFee: 100, orderType: 'TAKEAWAY' })
        .grandTotal,
    ).toBe(0);
  });
});
