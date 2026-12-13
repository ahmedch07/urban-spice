import { NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type ToppingDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { z } from 'zod';
import {
  flag,
  objectId,
  optionalCount,
  optionalMoney,
  parseBody,
  requiredText,
} from '@/lib/validation';

const createToppingSchema = z.object({
  name: requiredText('Name', 80),
  additionalPrice: optionalMoney('Additional price'),
  stock: optionalCount('Stock'),
});
const updateToppingSchema = z.object({
  id: objectId('topping id'),
  name: requiredText('Name', 80).optional(),
  additionalPrice: optionalMoney('Additional price'),
  stock: optionalCount('Stock'),
  active: flag.optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const toppings = await (await collection('Topping')).find({}).sort({ name: 1 }).toArray();
    return NextResponse.json({ toppings: toppings.map((t) => fromDb('Topping', t)) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch toppings' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, createToppingSchema);
    if (!parsed.ok) return parsed.response;
    const { name, additionalPrice, stock } = parsed.data;

    const newTopping = newDoc('Topping', {
      name,
      additionalPrice: additionalPrice ?? 0,
      stock: stock || 500,
    });
    await (await collection('Topping')).insertOne(newTopping);

    return NextResponse.json({ success: true, topping: fromDb('Topping', newTopping) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create topping' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateToppingSchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, additionalPrice, stock, active } = parsed.data;
    const toppingId = toObjectId(id);
    if (!toppingId) throw new Error(`Malformed topping id: ${id}`);

    const data: Partial<ToppingDoc> = {
      name,
      additionalPrice,
      stock,
      active,
    };
    // Fields that were not sent are left unchanged.
    const $set = Object.fromEntries(
      Object.entries({ ...data, ...touched('Topping') }).filter(([, value]) => value !== undefined),
    ) as Partial<ToppingDoc>;

    const updated = await (
      await collection('Topping')
    ).findOneAndUpdate({ _id: toppingId }, { $set }, { returnDocument: 'after' });
    if (!updated) return NextResponse.json({ error: 'Topping not found' }, { status: 404 });

    return NextResponse.json({ success: true, topping: fromDb('Topping', updated) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update topping' }, { status: 500 });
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

    const toppingId = toObjectId(id);
    if (!toppingId) throw new Error(`Malformed topping id: ${id}`);

    await withTransaction(async (txn) => {
      const deleted = await (
        await collection('Topping')
      ).findOneAndDelete({ _id: toppingId }, { session: txn });
      if (!deleted) throw new Error('No record was found for a delete.');
      // OrderItemTopping.toppingId SET NULL.
      await (
        await collection('OrderItemTopping')
      ).updateMany({ toppingId }, { $set: { toppingId: null } }, { session: txn });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete topping' }, { status: 500 });
  }
}
