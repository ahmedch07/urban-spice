import { collection, newDoc, touched, type CustomerDoc } from '@/lib/db';

/* Staff account and customer lookups for online orders. */

/** The first active staff account (by creation), which online orders are booked under. */
export async function findStaffUser(): Promise<{ id: string } | null> {
  const user = await (
    await collection('User')
  ).findOne({ active: true }, { sort: { createdAt: 1 }, projection: { _id: 1 } });
  return user ? { id: user._id.toHexString() } : null;
}

/** Find the customer by phone: update name (and address if given), or create. */
export async function upsertCustomer(
  name: string,
  phone: string,
  address: string,
): Promise<CustomerDoc> {
  const update: Partial<CustomerDoc> = {
    name,
    ...(address ? { address } : {}),
    ...touched('Customer'),
  };
  const { _id, ...insertOnly } = newDoc('Customer', { name, phone, address: address || null });
  const onInsert: Partial<CustomerDoc> = { _id, ...insertOnly };
  for (const key of Object.keys(update) as (keyof CustomerDoc)[]) delete onInsert[key];
  const customer = await (
    await collection('Customer')
  ).findOneAndUpdate(
    { phone },
    { $set: update, $setOnInsert: onInsert },
    { upsert: true, returnDocument: 'after' },
  );
  if (!customer) throw new Error('Customer upsert failed');
  return customer;
}
