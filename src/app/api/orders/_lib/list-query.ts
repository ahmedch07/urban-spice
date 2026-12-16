import type { Filter } from 'mongodb';
import { collection, containsInsensitive, toObjectId, type OrderDoc } from '@/lib/db';
import { todayOrdersFilter } from '@/lib/sales-day';
import { isValidObjectId } from '@/lib/utils';

/* GET /api/orders: the Orders page's filters and paging. */

/** The query string's filters (range, status, payment, type, source, table, rider, search). */
export async function orderListFilter(searchParams: URLSearchParams): Promise<Filter<OrderDoc>> {
  const range = searchParams.get('range'); // today, all
  const status = searchParams.get('status');
  const paymentStatus = searchParams.get('paymentStatus');
  const orderType = searchParams.get('orderType');
  const source = searchParams.get('source');
  const tableId = searchParams.get('tableId');
  const riderId = searchParams.get('riderId');
  const search = searchParams.get('search');

  const whereClause: Filter<OrderDoc> = {};

  if (range === 'today') Object.assign(whereClause, await todayOrdersFilter());

  if (status && status !== 'ALL') {
    whereClause.status = status;
  }

  if (paymentStatus && paymentStatus !== 'ALL') {
    whereClause.paymentStatus = paymentStatus;
  }

  if (orderType && orderType !== 'ALL') {
    whereClause.orderType = orderType;
  }
  if (source && source !== 'ALL') whereClause.source = source;

  const tableObjectId = tableId && isValidObjectId(tableId) ? toObjectId(tableId) : null;
  if (tableObjectId) {
    whereClause.tableId = tableObjectId;
  }

  const riderObjectId = riderId && isValidObjectId(riderId) ? toObjectId(riderId) : null;
  if (riderObjectId) {
    whereClause.riderId = riderObjectId;
  }

  if (search && search.trim()) {
    const query = search.trim();
    whereClause.$or = [
      { invoiceNo: containsInsensitive(query) },
      { tableNo: containsInsensitive(query) },
      { riderName: containsInsensitive(query) },
    ];
  }
  return whereClause;
}

/** One page of matching orders, newest first, and how many match in all. */
export async function findOrderPage(whereClause: Filter<OrderDoc>, page: number, limit: number) {
  // A non-integer limit/page or a negative skip is refused.
  const skip = (page - 1) * limit;
  if (!Number.isInteger(limit) || !Number.isInteger(skip) || skip < 0) {
    throw new Error('Invalid pagination');
  }

  const ordersCollection = await collection('Order');
  const totalCount = await ordersCollection.countDocuments(whereClause);
  // A negative `limit` returns the last |take| rows of the ordering
  // (after skipping from the end); take 0 returns nothing.
  const orderDocs =
    limit === 0
      ? []
      : limit > 0
        ? await ordersCollection
            .find(whereClause)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .toArray()
        : (
            await ordersCollection
              .find(whereClause)
              .sort({ createdAt: 1 })
              .skip(skip)
              .limit(-limit)
              .toArray()
          ).reverse();
  return { orderDocs, totalCount };
}
