import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/types';
import {
  collection,
  fromDb,
  groupBy,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type PizzaFlavorDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { createSafeAuditLog } from '@/app/api/products/_lib/audit';
import { z } from 'zod';
import { flag, money, objectId, optionalText, parseBody, requiredText } from '@/lib/validation';

const flavorPricesSchema = z
  .array(z.object({ sizeId: objectId('size id'), price: money('Price') }))
  .max(20, 'Too many sizes');
const createFlavorSchema = z.object({
  name: requiredText('Flavor name', 80),
  description: optionalText(1000),
  image: optionalText(1000),
  prices: flavorPricesSchema.default([]),
});
const updateFlavorSchema = z.object({
  id: objectId('flavor id'),
  name: requiredText('Flavor name', 80).optional(),
  description: optionalText(1000),
  image: optionalText(1000),
  active: flag.optional(),
  prices: flavorPricesSchema.optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const flavorDocs = await (
      await collection('PizzaFlavor')
    )
      .find({})
      .sort({ sortOrder: 1 })
      .toArray();
    const priceDocs = await (
      await collection('PizzaFlavorPrice')
    )
      .find({ flavorId: { $in: flavorDocs.map((f) => f._id) } })
      .toArray();
    const sizeDocs = await (
      await collection('PizzaSize')
    )
      .find({ _id: { $in: priceDocs.map((p) => p.sizeId) } })
      .toArray();
    const sizesById = new Map(sizeDocs.map((s) => [s._id.toHexString(), fromDb('PizzaSize', s)]));
    const pricesByFlavor = groupBy(priceDocs, (p) => p.flavorId.toHexString());

    const flavors = flavorDocs.map((f) => ({
      ...fromDb('PizzaFlavor', f),
      flavorPrices: (pricesByFlavor.get(f._id.toHexString()) ?? []).map((p) => ({
        ...fromDb('PizzaFlavorPrice', p),
        size: sizesById.get(p.sizeId.toHexString()) ?? null,
      })),
    }));
    return NextResponse.json({ flavors });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch flavors' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, createFlavorSchema);
    if (!parsed.ok) return parsed.response;
    const { name, description, image, prices } = parsed.data;

    const newFlavor = newDoc('PizzaFlavor', {
      name,
      description: description || null,
      image: image || null,
    });
    await (await collection('PizzaFlavor')).insertOne(newFlavor);

    if (prices.length > 0) {
      // One insert per price, no transaction: a failure leaves earlier rows, as before.
      const priceCol = await collection('PizzaFlavorPrice');
      for (const p of prices) {
        await priceCol.insertOne(
          newDoc('PizzaFlavorPrice', { flavorId: newFlavor._id, sizeId: p.sizeId, price: p.price }),
        );
      }
    }

    await createSafeAuditLog(
      session.userId,
      session.name,
      'CREATE_PIZZA_FLAVOR',
      `Created pizza flavor ${newFlavor.name}`,
    );

    return NextResponse.json({ success: true, flavor: fromDb('PizzaFlavor', newFlavor) });
  } catch (error) {
    console.error('Flavor create error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to create pizza flavor') },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateFlavorSchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, description, image, active, prices } = parsed.data;

    const flavorId = toObjectId(id);
    if (!flavorId) throw new Error(`Malformed flavor id: ${id}`);

    const data: Partial<PizzaFlavorDoc> = {
      name,
      description: description === undefined ? undefined : description || null,
      image: image === undefined ? undefined : image || null,
      active,
    };
    // Fields that were not sent are left unchanged.
    const $set = Object.fromEntries(
      Object.entries({ ...data, ...touched('PizzaFlavor') }).filter(
        ([, value]) => value !== undefined,
      ),
    ) as Partial<PizzaFlavorDoc>;

    const updated = await (
      await collection('PizzaFlavor')
    ).findOneAndUpdate({ _id: flavorId }, { $set }, { returnDocument: 'after' });
    if (!updated) return NextResponse.json({ error: 'Flavor not found' }, { status: 404 });

    if (prices && prices.length > 0) {
      const priceCol = await collection('PizzaFlavorPrice');
      for (const p of prices) {
        const sizeId = toObjectId(p.sizeId);
        if (!sizeId) throw new Error(`Malformed size id: ${p.sizeId}`);
        await priceCol.updateOne(
          { flavorId, sizeId },
          { $set: { price: p.price } },
          { upsert: true },
        );
      }
    }

    await createSafeAuditLog(
      session.userId,
      session.name,
      'UPDATE_PIZZA_FLAVOR',
      `Updated pizza flavor ${updated.name}`,
    );

    return NextResponse.json({ success: true, flavor: fromDb('PizzaFlavor', updated) });
  } catch (error) {
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update pizza flavor') },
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

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const flavorId = toObjectId(id);
    if (!flavorId) throw new Error(`Malformed flavor id: ${id}`);

    const deleted = await withTransaction(async (txn) => {
      const doc = await (
        await collection('PizzaFlavor')
      ).findOneAndDelete({ _id: flavorId }, { session: txn });
      if (!doc) throw new Error('No record was found for a delete.');
      // PizzaFlavorPrice CASCADE, OrderItem.flavorId SET NULL.
      await (await collection('PizzaFlavorPrice')).deleteMany({ flavorId }, { session: txn });
      await (
        await collection('OrderItem')
      ).updateMany({ flavorId }, { $set: { flavorId: null } }, { session: txn });
      return doc;
    });

    await createSafeAuditLog(
      session.userId,
      session.name,
      'DELETE_PIZZA_FLAVOR',
      `Deleted pizza flavor ${deleted.name}`,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to delete pizza flavor') },
      { status: 500 },
    );
  }
}
