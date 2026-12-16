import type { ClientSession } from 'mongodb';
import {
  catalogIdsFor,
  type PricedItem,
  type PricingCatalog,
  type PricingItemInput,
} from '@/lib/order-pricing';
import { collection, toObjectId, toObjectIds, touched } from './helpers';
import type { NewOrderItem } from './orders';

/* Database side of pricing an order: used by the POS and the customer website alike. */

/** Loads just the catalog documents these cart lines refer to. */
export async function loadPricingCatalog(
  items: PricingItemInput[],
  previousUnitPrices?: Map<string, number>,
): Promise<PricingCatalog> {
  const ids = catalogIdsFor(items);
  const [products, flavors, sizes, crusts, toppings, flavorPrices, categories] = await Promise.all([
    collection('Product'),
    collection('PizzaFlavor'),
    collection('PizzaSize'),
    collection('Crust'),
    collection('Topping'),
    collection('PizzaFlavorPrice'),
    collection('Category'),
  ]);

  const [cartProducts, flavorDocs, sizeDocs, crustDocs, toppingDocs, priceDocs, pizzaDocs] =
    await Promise.all([
      ids.productIds.length
        ? products.find({ _id: { $in: toObjectIds(ids.productIds) } }).toArray()
        : [],
      ids.flavorIds.length
        ? flavors.find({ _id: { $in: toObjectIds(ids.flavorIds) } }).toArray()
        : [],
      ids.sizeIds.length ? sizes.find({ _id: { $in: toObjectIds(ids.sizeIds) } }).toArray() : [],
      ids.crustIds.length ? crusts.find({ _id: { $in: toObjectIds(ids.crustIds) } }).toArray() : [],
      toppings.find({}).toArray(),
      ids.flavorIds.length
        ? flavorPrices.find({ flavorId: { $in: toObjectIds(ids.flavorIds) } }).toArray()
        : [],
      // A short list: one pizza product per flavor, matched to flavors by name.
      ids.flavorIds.length ? products.find({ isPizza: true }).toArray() : [],
    ]);

  const nameKey = (name: string) => name.trim().toLowerCase();
  const pizzaByName = new Map(pizzaDocs.map((p) => [nameKey(p.name), p]));
  const pizzaProductByFlavor = new Map<string, string>();
  for (const flavor of flavorDocs) {
    const pizza = pizzaByName.get(nameKey(flavor.name));
    if (pizza) pizzaProductByFlavor.set(flavor._id.toHexString(), pizza._id.toHexString());
  }
  const loadedIds = new Set(cartProducts.map((p) => p._id.toHexString()));
  const productDocs = [
    ...cartProducts,
    ...pizzaDocs.filter((pizza) => !loadedIds.has(pizza._id.toHexString())),
  ];

  const categoryIds = [...new Set(productDocs.map((p) => p.categoryId.toHexString()))];
  const categoryDocs = categoryIds.length
    ? await categories
        .find({ _id: { $in: toObjectIds(categoryIds) } }, { projection: { _id: 1, slug: 1 } })
        .toArray()
    : [];
  const slugByCategory = new Map(categoryDocs.map((c) => [c._id.toHexString(), c.slug]));

  return {
    products: new Map(
      productDocs.map((p) => [
        p._id.toHexString(),
        {
          id: p._id.toHexString(),
          name: p.name,
          basePrice: Number(p.basePrice) || 0,
          isPizza: Boolean(p.isPizza),
          categorySlug: slugByCategory.get(p.categoryId.toHexString()) ?? null,
          active: p.active !== false,
          stock: Number(p.stock) || 0,
        },
      ]),
    ),
    flavors: new Map(
      flavorDocs.map((f) => [
        f._id.toHexString(),
        {
          id: f._id.toHexString(),
          name: f.name,
          prices: new Map(
            priceDocs
              .filter((price) => price.flavorId.equals(f._id))
              .map((price) => [price.sizeId.toHexString(), Number(price.price) || 0]),
          ),
        },
      ]),
    ),
    sizes: new Map(
      sizeDocs.map((s) => [
        s._id.toHexString(),
        { id: s._id.toHexString(), name: s.name, code: s.code },
      ]),
    ),
    crusts: new Map(
      crustDocs.map((c) => [
        c._id.toHexString(),
        {
          id: c._id.toHexString(),
          name: c.name,
          additionalPrice: Number(c.additionalPrice) || 0,
          active: c.active !== false,
        },
      ]),
    ),
    toppings: new Map(
      toppingDocs.map((t) => [
        t._id.toHexString(),
        {
          id: t._id.toHexString(),
          name: t.name,
          additionalPrice: Number(t.additionalPrice) || 0,
          available: t.active !== false && Number(t.stock) > 0,
        },
      ]),
    ),
    pizzaProductByFlavor,
    previousUnitPrices,
  };
}

/** A product ran out between the stock check and saving the order. */
export class OutOfStockError extends Error {}

/**
 * Takes the order's products out of stock inside its transaction. A product
 * without enough left aborts the whole order, so stock never goes below zero,
 * even when two tills sell the last one at the same moment.
 */
export async function decrementStock(
  quantities: Map<string, number>,
  catalog: PricingCatalog,
  session: ClientSession,
) {
  const products = await collection('Product');
  for (const [productId, quantity] of quantities) {
    const result = await products.updateOne(
      { _id: toObjectId(productId) ?? undefined, stock: { $gte: quantity } },
      { $inc: { stock: -quantity }, $set: touched('Product') },
      { session },
    );
    if (result.matchedCount === 0) {
      const name = catalog.products.get(productId)?.name ?? 'An item';
      throw new OutOfStockError(`${name} just ran out of stock.`);
    }
  }
}

/** A priced line as the OrderItem (+ toppings) documents to insert. */
export function toNewOrderItem(item: PricedItem): NewOrderItem {
  return {
    item: {
      productId: item.productId,
      flavorId: item.flavorId,
      sizeId: item.sizeId,
      crustId: item.crustId,
      productName: item.productName,
      flavorName: item.flavorName,
      sizeName: item.sizeName,
      crustName: item.crustName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
      total: item.total,
      specialInstructions: item.specialInstructions,
    },
    toppings: item.toppings.map((topping) => ({
      toppingId: topping.toppingId,
      toppingName: topping.toppingName,
      price: topping.price,
    })),
  };
}
