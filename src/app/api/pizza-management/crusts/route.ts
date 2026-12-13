import { NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type CrustDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { z } from 'zod';
import { flag, objectId, optionalMoney, parseBody, requiredText } from '@/lib/validation';

const createCrustSchema = z.object({
  name: requiredText('Name', 80),
  additionalPrice: optionalMoney('Additional price'),
});
const updateCrustSchema = z.object({
  id: objectId('crust id'),
  name: requiredText('Name', 80).optional(),
  additionalPrice: optionalMoney('Additional price'),
  active: flag.optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const crusts = await (await collection('Crust')).find({}).sort({ name: 1 }).toArray();
    return NextResponse.json({ crusts: crusts.map((c) => fromDb('Crust', c)) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch crusts' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, createCrustSchema);
    if (!parsed.ok) return parsed.response;
    const { name, additionalPrice } = parsed.data;

    const newCrust = newDoc('Crust', {
      name,
      additionalPrice: additionalPrice ?? 0,
    });
    await (await collection('Crust')).insertOne(newCrust);

    return NextResponse.json({ success: true, crust: fromDb('Crust', newCrust) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create crust' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateCrustSchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, additionalPrice, active } = parsed.data;
    const crustId = toObjectId(id);
    if (!crustId) throw new Error(`Malformed crust id: ${id}`);

    const data: Partial<CrustDoc> = {
      name,
      additionalPrice,
      active,
    };
    // Fields that were not sent are left unchanged.
    const $set = Object.fromEntries(
      Object.entries({ ...data, ...touched('Crust') }).filter(([, value]) => value !== undefined),
    ) as Partial<CrustDoc>;

    const updated = await (
      await collection('Crust')
    ).findOneAndUpdate({ _id: crustId }, { $set }, { returnDocument: 'after' });
    if (!updated) return NextResponse.json({ error: 'Crust not found' }, { status: 404 });

    return NextResponse.json({ success: true, crust: fromDb('Crust', updated) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update crust' }, { status: 500 });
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

    const crustId = toObjectId(id);
    if (!crustId) throw new Error(`Malformed crust id: ${id}`);

    await withTransaction(async (txn) => {
      const deleted = await (
        await collection('Crust')
      ).findOneAndDelete({ _id: crustId }, { session: txn });
      if (!deleted) throw new Error('No record was found for a delete.');
      // OrderItem.crustId SET NULL.
      await (
        await collection('OrderItem')
      ).updateMany({ crustId }, { $set: { crustId: null } }, { session: txn });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete crust' }, { status: 500 });
  }
}
