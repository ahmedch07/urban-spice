import { NextResponse } from 'next/server';
import type { Filter, ObjectId } from 'mongodb';
import { collection, fromDb, type OrderDoc } from '@/lib/db';
import { loadOrders } from '@/lib/db/orders';
import {
  findActiveSalesDay,
  findCurrentOrLastSalesDay,
  getBusinessDateKey,
  getPeriodStartKey,
  salesDateOrdersFilter,
  startOfDateKey,
  toStoreStatus,
} from '@/lib/sales-day';
import { requireUser, MANAGEMENT_ROLES } from '@/lib/api-auth';
import { badRequest } from '@/lib/validation';
import { logger } from '@/lib/logger';

const REPORT_PERIODS = ['today', 'week', 'month', 'year'] as const;
type ReportPeriod = (typeof REPORT_PERIODS)[number];

export async function GET(request: Request) {
  const auth = await requireUser(MANAGEMENT_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const periodParam = searchParams.get('period') || 'month';
    if (!REPORT_PERIODS.includes(periodParam as ReportPeriod)) {
      return badRequest(`period must be one of: ${REPORT_PERIODS.join(', ')}`);
    }
    const period = periodParam as ReportPeriod;

    // Sales are counted by sales day (Open Store → Close Store), not midnight to
    // midnight: an order at 3 AM before closing belongs to the day that was open.
    const [activeSalesDay, shownSalesDay] = await Promise.all([
      findActiveSalesDay(),
      period === 'today' ? findCurrentOrLastSalesDay() : Promise.resolve(null),
    ]);
    const salesDaysCollection = await collection('SalesDay');

    let orderWhere: Filter<OrderDoc> | null;
    if (period === 'today') {
      // “Today” is the open sales day; once the store is closed, the day just closed.
      orderWhere = shownSalesDay ? await salesDateOrdersFilter(shownSalesDay.dateKey) : null;
    } else {
      const anchorKey = activeSalesDay?.dateKey ?? getBusinessDateKey();
      const startKey = getPeriodStartKey(period, anchorKey);
      const salesDayIds = (
        await salesDaysCollection
          .find({ dateKey: { $gte: startKey } }, { projection: { _id: 1 } })
          .toArray()
      ).map((d) => d._id);
      orderWhere = {
        $or: [
          { salesDayId: { $in: salesDayIds } },
          // Orders from before sales days existed fall back to their clock time.
          { salesDayId: null, createdAt: { $gte: startOfDateKey(startKey) } },
        ],
      };
    }

    const orderDocs = orderWhere
      ? await (
          await collection('Order')
        )
          .find({
            ...orderWhere,
            paymentStatus: 'PAID',
            status: { $nin: ['CANCELLED', 'REFUNDED'] },
          })
          .sort({ createdAt: 1 })
          .toArray()
      : [];
    const orders = await loadOrders(orderDocs, {
      table: true,
      customer: ['name', 'phone'],
      items: { product: ['costPrice'], toppings: true },
    });

    // Sales-day date of every order, for the daily trend.
    const salesDayIdsInOrders = [
      ...new Map(
        orderDocs
          .map((o) => o.salesDayId)
          .filter((id): id is ObjectId => Boolean(id))
          .map((id) => [id.toHexString(), id]),
      ).values(),
    ];
    const dateKeyBySalesDay = new Map(
      (salesDayIdsInOrders.length
        ? await salesDaysCollection
            .find({ _id: { $in: salesDayIdsInOrders } }, { projection: { _id: 1, dateKey: 1 } })
            .toArray()
        : []
      ).map((d) => [d._id.toHexString(), d.dateKey]),
    );

    // 1. Total Orders & Sales (Only settled & paid orders)
    const totalOrders = orders.length;
    const totalSales = orders.reduce((sum, o) => sum + o.grandTotal, 0);
    const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    // Calculate Estimated Cost & Profit
    let estimatedCost = 0;
    for (const order of orders) {
      for (const item of order.items ?? []) {
        const itemCost = (item.product?.costPrice || item.unitPrice * 0.4) * item.quantity;
        estimatedCost += itemCost;
      }
    }
    const estimatedProfit = Math.max(0, totalSales - estimatedCost);

    // 2. Sales Trend Breakdown (Daily aggregation)
    const salesByDayMap: Record<string, { date: string; sales: number; orders: number }> = {};
    for (const order of orders) {
      const dayKey =
        (order.salesDayId && dateKeyBySalesDay.get(order.salesDayId)) ||
        getBusinessDateKey(order.createdAt);
      if (!salesByDayMap[dayKey]) {
        salesByDayMap[dayKey] = { date: dayKey, sales: 0, orders: 0 };
      }
      salesByDayMap[dayKey].sales += order.grandTotal;
      salesByDayMap[dayKey].orders += 1;
    }
    const salesTrend = Object.values(salesByDayMap).sort((a, b) => a.date.localeCompare(b.date));

    // 3. Payment Method Distribution
    const paymentMap: Record<string, number> = { CASH: 0, CARD: 0, BANK: 0, ONLINE: 0 };
    for (const order of orders) {
      paymentMap[order.paymentMethod] = (paymentMap[order.paymentMethod] || 0) + order.grandTotal;
    }
    const paymentDistribution = Object.entries(paymentMap).map(([method, amount]) => ({
      method,
      amount,
    }));

    // 4. Best Selling Products
    const productSalesMap: Record<string, { name: string; quantity: number; total: number }> = {};
    for (const order of orders) {
      for (const item of order.items ?? []) {
        const name = item.productName;
        if (!productSalesMap[name]) {
          productSalesMap[name] = { name, quantity: 0, total: 0 };
        }
        productSalesMap[name].quantity += item.quantity;
        productSalesMap[name].total += item.total;
      }
    }
    const topProducts = Object.values(productSalesMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    // 5. Total Customers count
    const totalCustomers = await (await collection('Customer')).countDocuments();

    // 6. Low stock products
    const lowStockProducts = (
      await (
        await collection('Product')
      )
        .find({
          active: true,
          $expr: { $lte: ['$stock', '$minStock'] },
        })
        .toArray()
    ).map((doc) => {
      const product = fromDb('Product', doc);
      return {
        id: product.id,
        name: product.name,
        stock: product.stock,
        minStock: product.minStock,
        SKU: product.SKU,
      };
    });

    return NextResponse.json({
      metrics: {
        totalSales,
        totalRevenue: totalSales,
        totalOrders,
        averageOrderValue,
        estimatedProfit,
        totalCustomers,
        lowStockCount: lowStockProducts.length,
      },
      salesTrend,
      paymentDistribution,
      topProducts,
      lowStockProducts,
      storeOpen: Boolean(activeSalesDay),
      activeSalesDay: toStoreStatus(activeSalesDay).salesDay,
      // The sales day the “today” figures are for (null for other periods).
      salesDay: toStoreStatus(shownSalesDay).salesDay,
      salesOrders: orders.map((order) => ({
        id: order.id,
        invoiceNo: order.invoiceNo,
        createdAt: order.createdAt,
        status: order.status,
        paymentStatus: order.paymentStatus,
        orderType: order.orderType,
        tableNo: order.tableNo,
        table: order.table,
        paymentMethod: order.paymentMethod,
        grandTotal: order.grandTotal,
        customer: order.customer,
        items: order.items,
      })),
    });
  } catch (error) {
    logger.error('Reports API error', error);
    return NextResponse.json({ error: 'Failed to generate reports' }, { status: 500 });
  }
}
