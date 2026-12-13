import { NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import { errorMessage } from '@/lib/types';
import {
  collection,
  fromDb,
  groupBy,
  isDuplicateKeyError,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type CustomerDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { objectId, parseBody } from '@/lib/validation';
import { customerFormSchema } from '@/lib/schemas/forms';

/** Used when a customer is saved without a city. */
const DEFAULT_CITY = 'Lahore';
const updateCustomerSchema = customerFormSchema.extend({ id: objectId('customer id') });

const NOT_FOUND = 'Customer not found.';
const PHONE_TAKEN = 'A customer with this phone number already exists.';

/** Case-sensitive substring match on the literal text. */
function contains(text: string): { $regex: string } {
  return { $regex: text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') };
}

export async function GET(request: Request) {
  try {
    if (!(await getCurrentUser()))
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    const whereClause: Filter<CustomerDoc> = {};
    if (query) {
      whereClause.$or = [
        { name: contains(query) },
        { phone: contains(query) },
        { email: contains(query) },
      ];
    }

    const customersCollection = await collection('Customer');
    const docs = await customersCollection
      .find(whereClause)
      .sort({ updatedAt: -1 })
      .limit(20)
      .toArray();
    const customers = docs.map((doc) => fromDb('Customer', doc));

    const ordersCollection = await collection('Order');
    const orderDocs = await ordersCollection
      .find(
        { customerId: { $in: docs.map((doc) => doc._id) } },
        { projection: { customerId: 1, grandTotal: 1, createdAt: 1 } },
      )
      .sort({ createdAt: -1 })
      .toArray();
    const ordersByCustomer = groupBy(orderDocs, (o) => o.customerId?.toHexString() ?? '');

    const formatted = customers.map((c) => {
      const orders = ordersByCustomer.get(c.id) ?? [];
      const totalSpent = orders.reduce((sum, o) => sum + o.grandTotal, 0);
      const lastOrder = orders[0]?.createdAt || null;
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        whatsapp: c.whatsapp,
        email: c.email,
        address: c.address,
        city: c.city,
        notes: c.notes,
        totalOrders: orders.length,
        totalSpent,
        lastOrder,
      };
    });

    return NextResponse.json({ customers: formatted });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to search customers' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await getCurrentUser()))
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = await parseBody(request, customerFormSchema);
    if (!parsed.ok) return parsed.response;
    const { name, phone, whatsapp, email, address, city, notes } = parsed.data;

    const customers = await collection('Customer');
    const existingDoc = await customers.findOne({ phone });
    const existing = existingDoc ? fromDb('Customer', existingDoc) : null;

    if (existing) {
      return NextResponse.json(
        { error: 'Customer with this phone number already exists', customer: existing },
        { status: 409 },
      );
    }

    const doc = newDoc('Customer', {
      name,
      phone,
      whatsapp: whatsapp || null,
      email: email || null,
      address: address || null,
      city: city || DEFAULT_CITY,
      notes: notes || null,
    });
    await customers.insertOne(doc);
    const newCustomer = fromDb('Customer', doc);

    return NextResponse.json({ success: true, customer: newCustomer });
  } catch (error) {
    console.error('Customer create error:', error);
    return NextResponse.json({ error: 'Failed to create customer' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    if (!(await getCurrentUser()))
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parsed = await parseBody(request, updateCustomerSchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, phone, whatsapp, email, address, city, notes } = parsed.data;

    const customerId = toObjectId(id);
    const customers = await collection('Customer');
    const updated = customerId
      ? await customers.findOneAndUpdate(
          { _id: customerId },
          {
            $set: {
              name,
              phone,
              whatsapp: whatsapp || null,
              email: email || null,
              address: address || null,
              city: city || DEFAULT_CITY,
              notes: notes || null,
              ...touched('Customer'),
            },
          },
          { returnDocument: 'after' },
        )
      : null;
    if (!updated) {
      return NextResponse.json({ error: NOT_FOUND }, { status: 404 });
    }
    const updatedCustomer = fromDb('Customer', updated);

    return NextResponse.json({ success: true, customer: updatedCustomer });
  } catch (error) {
    console.error('Customer update error:', error);
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: PHONE_TAKEN }, { status: 409 });
    }
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update customer') },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await getCurrentUser()))
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Customer ID required' }, { status: 400 });
    }

    const customerId = toObjectId(id);
    const deleted = customerId
      ? await withTransaction(async (tx) => {
          const customers = await collection('Customer');
          const customer = await customers.findOneAndDelete({ _id: customerId }, { session: tx });
          if (!customer) return null;
          // Order.customerId: ON DELETE SET NULL
          const orders = await collection('Order');
          await orders.updateMany({ customerId }, { $set: { customerId: null } }, { session: tx });
          return customer;
        })
      : null;
    if (!deleted) {
      return NextResponse.json({ error: NOT_FOUND }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Customer delete error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to delete customer') },
      { status: 500 },
    );
  }
}
