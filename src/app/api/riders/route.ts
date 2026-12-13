import { NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import { errorMessage } from '@/lib/types';
import {
  collection,
  fromDb,
  isDuplicateKeyError,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type RiderDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { isValidObjectId } from '@/lib/utils';
import { requireUser } from '@/lib/api-auth';
import { flag, objectId, parseBody } from '@/lib/validation';
import { riderFormSchema } from '@/lib/schemas/forms';

/** Partial update: any rider field, plus the active toggle. */
const updateRiderSchema = riderFormSchema
  .partial()
  .extend({ id: objectId('rider id'), active: flag.optional() });

const NOT_FOUND = 'Rider not found.';
const PHONE_TAKEN = 'A rider with this phone number already exists.';

export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const all = searchParams.get('all') === 'true';

    const whereClause: Filter<RiderDoc> = {};
    if (!all) {
      whereClause.active = true;
    }

    const ridersCollection = await collection('Rider');
    const docs = await ridersCollection.find(whereClause).sort({ name: 1 }).toArray();
    const riders = docs.map((doc) => fromDb('Rider', doc));

    return NextResponse.json({ riders });
  } catch (error) {
    console.error('Fetch riders error:', error);
    return NextResponse.json({ error: 'Failed to fetch delivery riders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const parsed = await parseBody(request, riderFormSchema);
    if (!parsed.ok) return parsed.response;
    const { name, phone, vehicleNo } = parsed.data;

    const riders = await collection('Rider');
    const existingRider = await riders.findOne({ phone }, { projection: { _id: 1 } });

    if (existingRider) {
      return NextResponse.json(
        { error: 'A rider with this phone number already exists' },
        { status: 400 },
      );
    }

    const doc = newDoc('Rider', {
      name,
      phone,
      vehicleNo: vehicleNo || null,
      active: true,
    });
    await riders.insertOne(doc);
    const rider = fromDb('Rider', doc);

    return NextResponse.json({ success: true, rider });
  } catch (error) {
    console.error('Create rider error:', error);
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: PHONE_TAKEN }, { status: 409 });
    }
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to create delivery rider') },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateRiderSchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, phone, vehicleNo, active } = parsed.data;
    const riderId = toObjectId(id);
    if (!riderId) return NextResponse.json({ error: 'Invalid rider ID' }, { status: 400 });

    const updateData: Partial<RiderDoc> = { ...touched('Rider') };
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (vehicleNo !== undefined) updateData.vehicleNo = vehicleNo || null;
    if (active !== undefined) updateData.active = active;

    const riders = await collection('Rider');
    const updated = await riders.findOneAndUpdate(
      { _id: riderId },
      { $set: updateData },
      { returnDocument: 'after' },
    );
    if (!updated) {
      return NextResponse.json({ error: NOT_FOUND }, { status: 404 });
    }
    const rider = fromDb('Rider', updated);

    return NextResponse.json({ success: true, rider });
  } catch (error) {
    console.error('Update rider error:', error);
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: PHONE_TAKEN }, { status: 409 });
    }
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update delivery rider') },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Only Admin can delete delivery riders' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    const riderId = isValidObjectId(id) ? toObjectId(id) : null;
    if (!id || !riderId) {
      return NextResponse.json({ error: 'Invalid rider ID' }, { status: 400 });
    }

    const deleted = await withTransaction(async (tx) => {
      const riders = await collection('Rider');
      const rider = await riders.findOneAndDelete({ _id: riderId }, { session: tx });
      if (!rider) return null;
      // Order.riderId: ON DELETE SET NULL
      const orders = await collection('Order');
      await orders.updateMany({ riderId: rider._id }, { $set: { riderId: null } }, { session: tx });
      return rider;
    });
    if (!deleted) {
      return NextResponse.json({ error: NOT_FOUND }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Delivery rider deleted successfully' });
  } catch (error) {
    console.error('Delete rider error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to delete delivery rider') },
      { status: 500 },
    );
  }
}
