import { NextResponse } from 'next/server';
import type { ObjectId } from 'mongodb';
import { errorMessage } from '@/lib/types';
import {
  byId,
  collection,
  fromDb,
  newDoc,
  toObjectId,
  toPlain,
  touched,
  withTransaction,
  type ProductDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { createSafeAuditLog } from './_lib/audit';
import { cascadeProductDelete } from './_lib/cascade';
import { z } from 'zod';
import {
  flag,
  money,
  objectId,
  optionalCount,
  optionalMoney,
  optionalText,
  parseBody,
  requiredText,
} from '@/lib/validation';

const productFields = {
  name: requiredText('Name', 120),
  SKU: requiredText('SKU', 60),
  categoryId: objectId('category'),
  basePrice: money('Base price'),
  costPrice: optionalMoney('Cost price'),
  stock: optionalCount('Stock'),
  minStock: optionalCount('Min stock'),
  description: optionalText(1000),
  image: optionalText(1000),
  isPizza: flag.optional(),
  // Pizza size prices; 0 or empty means "work it out from the base price".
  smallPrice: optionalMoney('Small price'),
  mediumPrice: optionalMoney('Medium price'),
  largePrice: optionalMoney('Large price'),
  xlargePrice: optionalMoney('XL price'),
};
const createProductSchema = z.object(productFields);
const updateProductSchema = z
  .object(productFields)
  .partial()
  .extend({ id: objectId('product id'), active: flag.optional() });

async function syncPizzaFlavorAndPrices(
  name: string,
  description: string | null,
  image: string | null,
  sizePrices: { small?: number; medium?: number; large?: number; xlarge?: number },
) {
  try {
    const sizesCol = await collection('PizzaSize');
    const flavorsCol = await collection('PizzaFlavor');
    const pricesCol = await collection('PizzaFlavorPrice');

    const sizes = await sizesCol.find({}).sort({ sortOrder: 1 }).toArray();

    const ensureSize = async (code: string, sizeName: string, sortOrder: number) => {
      const existing = sizes.find((s) => s.code === code);
      if (existing) return existing;
      const doc = newDoc('PizzaSize', { name: sizeName, code, sortOrder });
      await sizesCol.insertOne(doc);
      return doc;
    };

    const smallSize = await ensureSize('S', 'Small (7")', 1);
    const mediumSize = await ensureSize('M', 'Medium (10")', 2);
    const largeSize = await ensureSize('L', 'Large (13")', 3);
    const xlargeSize = await ensureSize('XL', 'X.Large (17")', 4);

    let flavorId: ObjectId;
    const flavor = await flavorsCol.findOne({ name });
    if (!flavor) {
      const doc = newDoc('PizzaFlavor', { name, description, image });
      await flavorsCol.insertOne(doc);
      flavorId = doc._id;
    } else {
      await flavorsCol.updateOne(
        { _id: flavor._id },
        { $set: { description, image, ...touched('PizzaFlavor') } },
      );
      flavorId = flavor._id;
    }

    const priceMap: { sizeId: ObjectId; price: number }[] = [];
    if (sizePrices.small !== undefined)
      priceMap.push({ sizeId: smallSize._id, price: sizePrices.small });
    if (sizePrices.medium !== undefined)
      priceMap.push({ sizeId: mediumSize._id, price: sizePrices.medium });
    if (sizePrices.large !== undefined)
      priceMap.push({ sizeId: largeSize._id, price: sizePrices.large });
    if (sizePrices.xlarge !== undefined)
      priceMap.push({ sizeId: xlargeSize._id, price: sizePrices.xlarge });

    for (const item of priceMap) {
      await pricesCol.updateOne(
        { flavorId, sizeId: item.sizeId },
        { $set: { price: item.price } },
        { upsert: true },
      );
    }
  } catch (err) {
    console.error('Failed to sync pizza flavor and prices:', err);
  }
}

/** Product with its full category, joined from the Category collection. */
async function withCategory(product: ProductDoc) {
  const category = await (await collection('Category')).findOne({ _id: product.categoryId });
  if (!category) {
    // Every product must belong to an existing category.
    throw new Error(
      'Inconsistent query result: Field category is required to return data, got `null` instead.',
    );
  }
  return { ...fromDb('Product', product), category: fromDb('Category', category) };
}

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const products = await (await collection('Product')).find({}).sort({ createdAt: -1 }).toArray();
    const categoryIds = [...byId(products.map((p) => ({ _id: p.categoryId }))).values()].map(
      (c) => c._id,
    );
    const categories = byId(
      await (
        await collection('Category')
      )
        .find({ _id: { $in: categoryIds } }, { projection: { _id: 1, name: 1, slug: 1 } })
        .toArray(),
    );
    return NextResponse.json({
      products: products.map((p) => {
        const category = categories.get(p.categoryId.toHexString());
        return { ...fromDb('Product', p), category: category ? toPlain(category) : null };
      }),
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, createProductSchema);
    if (!parsed.ok) return parsed.response;
    const {
      name,
      SKU,
      categoryId,
      basePrice,
      costPrice,
      stock,
      minStock,
      description,
      image,
      isPizza,
      smallPrice,
      mediumPrice,
      largePrice,
      xlargePrice,
    } = parsed.data;

    const products = await collection('Product');
    const existingSKU = await products.findOne({ SKU }, { projection: { _id: 1 } });
    if (existingSKU) {
      return NextResponse.json({ error: 'SKU already exists' }, { status: 400 });
    }

    const doc = newDoc('Product', {
      name,
      SKU,
      categoryId,
      basePrice,
      costPrice: costPrice ?? 0,
      stock: stock ?? 100,
      minStock: minStock ?? 10,
      description: description || null,
      image: image || null,
      isPizza: isPizza ?? false,
    });
    await products.insertOne(doc);
    const newProduct = await withCategory(doc);

    if (isPizza) {
      await syncPizzaFlavorAndPrices(newProduct.name, newProduct.description, newProduct.image, {
        small: smallPrice || basePrice,
        medium: mediumPrice || basePrice * 1.8,
        large: largePrice || basePrice * 2.5,
        xlarge: xlargePrice || basePrice * 3.2,
      });
    }

    await createSafeAuditLog(
      session.userId,
      session.name,
      'CREATE_PRODUCT',
      `Created product ${newProduct.name} (${newProduct.SKU})`,
    );

    return NextResponse.json({ success: true, product: newProduct });
  } catch (error) {
    console.error('Product create error:', error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateProductSchema);
    if (!parsed.ok) return parsed.response;
    const {
      id,
      name,
      SKU,
      categoryId,
      basePrice,
      costPrice,
      stock,
      minStock,
      description,
      image,
      active,
      isPizza,
      smallPrice,
      mediumPrice,
      largePrice,
      xlargePrice,
    } = parsed.data;

    const productId = toObjectId(id);
    if (!productId) throw new Error(`Malformed product id: ${id}`);

    const data: Partial<ProductDoc> = {
      name,
      SKU,
      basePrice,
      costPrice,
      stock,
      minStock,
      description: description === undefined ? undefined : description || null,
      image: image === undefined ? undefined : image || null,
      active,
      isPizza,
    };
    if (categoryId !== undefined) {
      const categoryOid = toObjectId(categoryId);
      if (!categoryOid) throw new Error(`Malformed category id: ${categoryId}`);
      data.categoryId = categoryOid;
    }
    // Fields that were not sent are left unchanged.
    const $set = Object.fromEntries(
      Object.entries({ ...data, ...touched('Product') }).filter(([, value]) => value !== undefined),
    ) as Partial<ProductDoc>;

    const updatedDoc = await (
      await collection('Product')
    ).findOneAndUpdate({ _id: productId }, { $set }, { returnDocument: 'after' });
    if (!updatedDoc) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    const updated = await withCategory(updatedDoc);

    if (updated.isPizza) {
      await syncPizzaFlavorAndPrices(updated.name, updated.description, updated.image, {
        small: smallPrice || undefined,
        medium: mediumPrice || undefined,
        large: largePrice || undefined,
        xlarge: xlargePrice || undefined,
      });
    }

    await createSafeAuditLog(
      session.userId,
      session.name,
      'UPDATE_PRODUCT',
      `Updated product ${updated.name} (${updated.SKU})`,
    );

    return NextResponse.json({ success: true, product: updated });
  } catch (error) {
    console.error('Product update error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update product') },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Product ID required' }, { status: 400 });
    }

    const productId = toObjectId(id);
    if (!productId) throw new Error(`Malformed product id: ${id}`);

    const deleted = await withTransaction(async (txn) => {
      const doc = await (
        await collection('Product')
      ).findOneAndDelete({ _id: productId }, { session: txn });
      if (!doc) throw new Error('No record was found for a delete.');
      await cascadeProductDelete([doc._id], txn);
      return doc;
    });

    await createSafeAuditLog(
      session.userId,
      session.name,
      'DELETE_PRODUCT',
      `Deleted product ${deleted.name} (${deleted.SKU})`,
    );

    return NextResponse.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}
