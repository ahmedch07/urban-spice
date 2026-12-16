import { collection, groupBy, toPlain } from '@/lib/db';
import type { MenuData, Product } from '@/components/landing/types';
import type { CategoryDoc, ProductDoc } from '@/lib/db/schema';

/** Fields of a product the public menu may show. */
export const PUBLIC_PRODUCT_PROJECTION = {
  _id: 1,
  name: 1,
  basePrice: 1,
  description: 1,
  image: 1,
  isPizza: 1,
  categoryId: 1,
} as const;

type PublicProductDoc = Pick<
  ProductDoc,
  '_id' | 'name' | 'basePrice' | 'description' | 'image' | 'isPizza' | 'categoryId'
>;

/** Optional fields that a document lacks are returned as null. */
export function toPublicProduct(
  p: PublicProductDoc,
  category?: Pick<CategoryDoc, 'name' | 'slug'>,
): Product {
  return {
    id: p._id.toHexString(),
    name: p.name,
    basePrice: p.basePrice,
    description: p.description ?? null,
    image: p.image ?? null,
    isPizza: p.isPizza ?? false,
    categoryId: p.categoryId.toHexString(),
    category: category ? { name: category.name, slug: category.slug } : null,
  };
}

export async function getPublicMenu(): Promise<MenuData> {
  const [categoryDocs, flavorDocs, sizes, crusts, toppings, settings] = await Promise.all([
    collection('Category').then((c) =>
      c
        .find({ active: true }, { projection: { _id: 1, name: 1, slug: 1, sortOrder: 1 } })
        .sort({ sortOrder: 1 })
        .toArray(),
    ),
    collection('PizzaFlavor').then((c) =>
      c
        .find({ active: true }, { projection: { _id: 1, name: 1, description: 1, image: 1 } })
        .sort({ sortOrder: 1 })
        .toArray(),
    ),
    collection('PizzaSize').then((c) =>
      c
        .find({}, { projection: { _id: 1, name: 1, code: 1 } })
        .sort({ sortOrder: 1 })
        .toArray(),
    ),
    collection('Crust').then((c) =>
      c
        .find({ active: true }, { projection: { _id: 1, name: 1, additionalPrice: 1 } })
        .sort({ name: 1 })
        .toArray(),
    ),
    collection('Topping').then((c) =>
      c
        .find({ active: true }, { projection: { _id: 1, name: 1, additionalPrice: 1 } })
        .sort({ name: 1 })
        .toArray(),
    ),
    collection('StoreSetting').then((c) =>
      c
        .find(
          {
            key: {
              $in: ['storeName', 'storeLogo', 'defaultDeliveryFee', 'storePhone', 'whatsappNumber'],
            },
          },
          { projection: { _id: 0, key: 1, value: 1 } },
        )
        .toArray(),
    ),
  ]);

  // Products of active categories only.
  const categoriesById = new Map(categoryDocs.map((c) => [c._id.toHexString(), c]));
  const [productDocs, priceDocs] = await Promise.all([
    collection('Product').then((c) =>
      c
        .find(
          { active: true, categoryId: { $in: categoryDocs.map((c) => c._id) } },
          { projection: PUBLIC_PRODUCT_PROJECTION },
        )
        .sort({ name: 1 })
        .toArray(),
    ),
    collection('PizzaFlavorPrice').then((c) =>
      c
        .find(
          { flavorId: { $in: flavorDocs.map((f) => f._id) } },
          { projection: { _id: 0, flavorId: 1, sizeId: 1, price: 1 } },
        )
        .toArray(),
    ),
  ]);
  const pricesByFlavor = groupBy(priceDocs, (p) => p.flavorId.toHexString());

  const products = productDocs.map((p) =>
    toPublicProduct(p, categoriesById.get(p.categoryId.toHexString())),
  );

  const flavors = flavorDocs.map((f) => ({
    id: f._id.toHexString(),
    name: f.name,
    description: f.description ?? null,
    image: f.image ?? null,
    flavorPrices: (pricesByFlavor.get(f._id.toHexString()) ?? []).map((p) => ({
      sizeId: p.sizeId.toHexString(),
      price: p.price,
    })),
  }));

  return {
    categories: categoryDocs.map((c) => ({
      id: c._id.toHexString(),
      name: c.name,
      slug: c.slug,
      sortOrder: c.sortOrder ?? 0,
    })),
    products,
    flavors,
    sizes: toPlain(sizes),
    crusts: crusts.map((c) => ({
      id: c._id.toHexString(),
      name: c.name,
      additionalPrice: c.additionalPrice ?? 0,
    })),
    toppings: toppings.map((t) => ({
      id: t._id.toHexString(),
      name: t.name,
      additionalPrice: t.additionalPrice ?? 0,
    })),
    settings: Object.fromEntries(settings.map((setting) => [setting.key, setting.value])),
  };
}
