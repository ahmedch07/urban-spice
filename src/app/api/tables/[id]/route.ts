import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/types';
import {
  collection,
  fromDb,
  toObjectId,
  touched,
  withTransaction,
  type RestaurantTableDoc,
} from '@/lib/db';
import { assertFieldTypes, loadOrders } from '@/lib/db/orders';
import { getCurrentUser } from '@/lib/auth';
import { isValidObjectId } from '@/lib/utils';
import { requireUser } from '@/lib/api-auth';
import { z } from 'zod';
import { count, flag, parseBody, requiredText } from '@/lib/validation';

const updateTableSchema = z.object({
  name: requiredText('Table name', 60).optional(),
  number: count('Table number').optional(),
  capacity: count('Capacity').optional(),
  status: z
    .enum(['AVAILABLE', 'OCCUPIED', 'RESERVED'], { message: 'Invalid table status' })
    .optional(),
  active: flag.optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: 'Invalid table ID' }, { status: 400 });
    }

    const tableDoc = await (
      await collection('RestaurantTable')
    ).findOne({ _id: toObjectId(id) ?? undefined });

    if (!tableDoc) {
      return NextResponse.json({ error: 'Table not found' }, { status: 404 });
    }

    const latestOrder = await (
      await collection('Order')
    ).findOne(
      {
        tableId: tableDoc._id,
        paymentStatus: 'UNPAID',
        status: { $nin: ['CANCELLED', 'REFUNDED'] },
      },
      { sort: { createdAt: -1 } },
    );
    const table = {
      ...fromDb('RestaurantTable', tableDoc),
      orders: await loadOrders(latestOrder ? [latestOrder] : [], { items: { toppings: true } }),
    };

    const activeOrder = table.orders.length > 0 ? table.orders[0] : null;

    return NextResponse.json({
      table: {
        ...table,
        status: activeOrder ? 'OCCUPIED' : table.status,
        activeOrder,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch table' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: 'Invalid table ID' }, { status: 400 });
    }

    const parsed = await parseBody(request, updateTableSchema);
    if (!parsed.ok) return parsed.response;
    const { name, number, capacity, status, active } = parsed.data;

    const updateData: Partial<RestaurantTableDoc> = {};
    if (name !== undefined) updateData.name = name;
    if (number !== undefined) updateData.number = number;
    if (capacity !== undefined) updateData.capacity = capacity;
    if (status !== undefined) updateData.status = status;
    if (active !== undefined) updateData.active = active;

    // MongoDB stores any type, so refuse values of the wrong type here.
    assertFieldTypes('RestaurantTable', updateData, {
      name: 'string',
      number: 'int',
      capacity: 'int',
    });
    const updatedDoc = await (
      await collection('RestaurantTable')
    ).findOneAndUpdate(
      { _id: toObjectId(id) ?? undefined },
      { $set: { ...updateData, ...touched('RestaurantTable') } },
      { returnDocument: 'after' },
    );
    if (!updatedDoc) throw new Error('Record to update not found.');
    const updatedTable = fromDb('RestaurantTable', updatedDoc);

    return NextResponse.json({ success: true, table: updatedTable });
  } catch (error) {
    console.error('Update table error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update table') },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only Admin can delete restaurant tables' },
        { status: 403 },
      );
    }

    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: 'Invalid table ID' }, { status: 400 });
    }

    // Check if table has active unpaid orders
    const tableId = toObjectId(id);
    const ordersCollection = await collection('Order');
    const activeOrder = await ordersCollection.findOne({
      tableId: tableId ?? undefined,
      paymentStatus: 'UNPAID',
      status: { $nin: ['CANCELLED', 'REFUNDED'] },
    });

    if (activeOrder) {
      return NextResponse.json(
        {
          error:
            'Cannot delete table with an active dining order. Settle or cancel the order first.',
        },
        { status: 400 },
      );
    }

    // Orders keep their tableNo but lose the link to the deleted table.
    await withTransaction(async (txn) => {
      const deleted = await (
        await collection('RestaurantTable')
      ).findOneAndDelete({ _id: tableId ?? undefined }, { session: txn });
      if (!deleted) throw new Error('Record to delete does not exist.');
      await ordersCollection.updateMany(
        { tableId: deleted._id },
        { $set: { tableId: null } },
        { session: txn },
      );
    });

    return NextResponse.json({ success: true, message: 'Table deleted successfully' });
  } catch (error) {
    console.error('Delete table error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to delete table') },
      { status: 500 },
    );
  }
}
