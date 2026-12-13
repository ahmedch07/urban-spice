import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/types';
import { collection, fromDb, newDoc } from '@/lib/db';
import { assertFieldTypes, loadOrders } from '@/lib/db/orders';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { parseBody } from '@/lib/validation';
import { tableFormSchema } from '@/lib/schemas/forms';

/** Same rules as the settings form; capacity may be left out (defaults to 4). */
const createTableSchema = tableFormSchema.partial({ capacity: true });

const DEFAULT_TABLES = Array.from({ length: 12 }, (_, index) => ({
  name: `Table ${index + 1}`,
  number: index + 1,
  capacity: index < 8 ? 4 : 6,
  status: 'AVAILABLE',
  active: true,
}));

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    // A newly connected database has no rows until the seed script is run.
    // Initialize the standard dining floor once so POS always has tables.
    const tablesCollection = await collection('RestaurantTable');
    const existingTableCount = await tablesCollection.countDocuments();
    if (existingTableCount === 0) {
      await tablesCollection.insertMany(
        DEFAULT_TABLES.map((table) => newDoc('RestaurantTable', table)),
      );
    }

    const tableDocs = await tablesCollection.find().sort({ number: 1 }).toArray();
    // Each table's newest open (unpaid, not cancelled/refunded) order.
    const openOrders = tableDocs.length
      ? await (
          await collection('Order')
        )
          .find({
            tableId: { $in: tableDocs.map((t) => t._id) },
            paymentStatus: 'UNPAID',
            status: { $nin: ['CANCELLED', 'REFUNDED'] },
          })
          .sort({ createdAt: -1 })
          .toArray()
      : [];
    const latestOrderDocs = [
      ...new Map(
        openOrders.reverse().map((order) => [order.tableId?.toHexString() ?? '', order]),
      ).values(),
    ];
    const latestOrders = await loadOrders(latestOrderDocs, {
      items: { toppings: true },
      customer: ['name', 'phone'],
    });
    const activeOrderByTable = new Map(latestOrders.map((order) => [order.tableId ?? '', order]));
    const tables = tableDocs.map((doc) => fromDb('RestaurantTable', doc));

    const formattedTables = tables.map((t) => {
      const activeOrder = activeOrderByTable.get(t.id) ?? null;
      return {
        id: t.id,
        name: t.name,
        number: t.number,
        capacity: t.capacity,
        // An open bill always takes priority. Otherwise retain the configured
        // status (especially RESERVED) instead of treating it as available.
        status: activeOrder ? 'OCCUPIED' : t.status || 'AVAILABLE',
        active: t.active,
        activeOrder,
      };
    });

    return NextResponse.json({ tables: formattedTables });
  } catch (error) {
    console.error('Fetch tables error:', error);
    return NextResponse.json({ error: 'Failed to fetch restaurant tables' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json(
        { error: 'Only Admin or Manager can configure restaurant tables' },
        { status: 403 },
      );
    }

    const parsed = await parseBody(request, createTableSchema);
    if (!parsed.ok) return parsed.response;
    const { name, number, capacity } = parsed.data;

    const tablesCollection = await collection('RestaurantTable');
    const existingNumber = await tablesCollection.findOne({ number: Number(number) });
    if (existingNumber) {
      return NextResponse.json({ error: `Table number ${number} already exists` }, { status: 400 });
    }

    const data = {
      name,
      number,
      capacity: capacity || 4,
      status: 'AVAILABLE',
      active: true,
    };
    assertFieldTypes('RestaurantTable', data, { name: 'string', number: 'int', capacity: 'int' });
    const tableDoc = newDoc('RestaurantTable', data);
    await tablesCollection.insertOne(tableDoc);
    const table = fromDb('RestaurantTable', tableDoc);

    return NextResponse.json({ success: true, table });
  } catch (error) {
    console.error('Create table error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to create table') },
      { status: 500 },
    );
  }
}
