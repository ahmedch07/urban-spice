import { NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type PizzaSizeDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { z } from 'zod';
import { objectId, optionalCount, parseBody, requiredText } from '@/lib/validation';

const createSizeSchema = z.object({
  name: requiredText('Name', 40),
  code: requiredText('Code', 10),
  sortOrder: optionalCount('Sort order'),
});
const updateSizeSchema = z.object({
  id: objectId('size id'),
  name: requiredText('Name', 40).optional(),
  code: requiredText('Code', 10).optional(),
  sortOrder: optionalCount('Sort order'),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const sizes = await (await collection('PizzaSize')).find({}).sort({ sortOrder: 1 }).toArray();
    return NextResponse.json({ sizes: sizes.map((s) => fromDb('PizzaSize', s)) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch pizza sizes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, createSizeSchema);
    if (!parsed.ok) return parsed.response;
    const { name, code, sortOrder } = parsed.data;

    const newSize = newDoc('PizzaSize', {
      name,
      code: code.toUpperCase(),
      sortOrder: sortOrder ?? 0,
    });
    await (await collection('PizzaSize')).insertOne(newSize);

    return NextResponse.json({ success: true, size: fromDb('PizzaSize', newSize) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create size' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateSizeSchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, code, sortOrder } = parsed.data;
    const sizeId = toObjectId(id);
    if (!sizeId) throw new Error(`Malformed size id: ${id}`);

    const data: Partial<PizzaSizeDoc> = {
      name,
      code: code?.toUpperCase(),
      sortOrder,
    };
    // Fields that were not sent are left unchanged.
    const $set = Object.fromEntries(
      Object.entries({ ...data, ...touched('PizzaSize') }).filter(
        ([, value]) => value !== undefined,
      ),
    ) as Partial<PizzaSizeDoc>;

    const updated = await (
      await collection('PizzaSize')
    ).findOneAndUpdate({ _id: sizeId }, { $set }, { returnDocument: 'after' });
    if (!updated) return NextResponse.json({ error: 'Size not found' }, { status: 404 });

    return NextResponse.json({ success: true, size: fromDb('PizzaSize', updated) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update size' }, { status: 500 });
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
      return NextResponse.json({ error: 'Size ID is required' }, { status: 400 });
    }

    const sizeId = toObjectId(id);
    if (!sizeId) throw new Error(`Malformed size id: ${id}`);

    await withTransaction(async (txn) => {
      const deleted = await (
        await collection('PizzaSize')
      ).findOneAndDelete({ _id: sizeId }, { session: txn });
      if (!deleted) throw new Error('No record was found for a delete.');
      // PizzaFlavorPrice CASCADE; OrderItem.sizeId and Recipe.sizeId SET NULL.
      await (await collection('PizzaFlavorPrice')).deleteMany({ sizeId }, { session: txn });
      await (
        await collection('OrderItem')
      ).updateMany({ sizeId }, { $set: { sizeId: null } }, { session: txn });
      await (
        await collection('Recipe')
      ).updateMany({ sizeId }, { $set: { sizeId: null } }, { session: txn });
    });

    return NextResponse.json({ success: true, message: 'Size deleted successfully' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete size' }, { status: 500 });
  }
}
