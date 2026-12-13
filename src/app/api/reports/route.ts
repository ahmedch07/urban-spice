import { NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import { collection, fromDb, toObjectId, type OrderDoc } from '@/lib/db';
import { loadOrders } from '@/lib/db/orders';
import { getCurrentUser } from '@/lib/auth';
import { findActiveSalesDay } from '@/lib/sales-day';
import { requireUser, MANAGEMENT_ROLES } from '@/lib/api-auth';
import { badRequest } from '@/lib/validation';

const REPORT_PERIODS = ['today', 'week', 'month', 'year'] as const;
type ReportPeriod = (typeof REPORT_PERIODS)[number];

function getDateRange(period: string, now = new Date()) {
  const startDate = new Date(now);
  startDate.setHours(0, 0, 0, 0);

  if (period === 'today') return startDate;
  if (period === 'week') {
    startDate.setDate(startDate.getDate() - startDate.getDay());
    return startDate;
  }
  if (period === 'year') {
    startDate.setMonth(0, 1);
    return startDate;
  }

  startDate.setDate(1);
  return startDate;
}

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

    const startDate = getDateRange(period);
    const activeSalesDay = period === 'today' ? await findActiveSalesDay() : null;
    const orderWhere: Filter<OrderDoc> = {
      paymentStatus: 'PAID',
      status: { $nin: ['CANCELLED', 'REFUNDED'] },
    };

    // “Today” means the manually-opened sales day—not midnight to midnight.
    // After Close Day there is no open day yet, so “today” has no sales.
    const salesDayId = period === 'today' ? toObjectId(activeSalesDay?.id) : null;
    const hasNoOpenDay = period === 'today' && !salesDayId;
    if (salesDayId) orderWhere.salesDayId = salesDayId;
    else orderWhere.createdAt = { $gte: startDate };

    // 1. Total Orders & Sales (Only settled & paid orders)
    const orderDocs = hasNoOpenDay
      ? []
      : await (await collection('Order')).find(orderWhere).sort({ createdAt: 1 }).toArray();
    const orders = await loadOrders(orderDocs, {
      table: true,
      customer: ['name', 'phone'],
      items: { product: ['costPrice'], toppings: true },
    });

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
      const dayKey = order.createdAt.toISOString().split('T')[0];
      if (!salesByDayMap[dayKey]) {
        salesByDayMap[dayKey] = { date: dayKey, sales: 0, orders: 0 };
      }
      salesByDayMap[dayKey].sales += order.grandTotal;
      salesByDayMap[dayKey].orders += 1;
    }
    const salesTrend = Object.values(salesByDayMap);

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
      activeSalesDay: activeSalesDay
        ? {
            id: activeSalesDay.id,
            dateKey: activeSalesDay.dateKey,
            openedAt: activeSalesDay.openedAt || activeSalesDay.createdAt,
          }
        : null,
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
    console.error('Reports API error:', error);
    return NextResponse.json({ error: 'Failed to generate reports' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const session = await getCurrentUser();
    if (!session || !['ADMIN', 'MANAGER'].includes(session.role)) {
      return NextResponse.json(
        { error: 'Only Admin or Manager can close a sales day' },
        { status: 403 },
      );
    }

    const activeSalesDay = await findActiveSalesDay();
    if (!activeSalesDay) {
      return NextResponse.json({ error: 'There is no open sales day to close.' }, { status: 400 });
    }

    const closed = await (
      await collection('SalesDay')
    ).findOneAndUpdate(
      { _id: toObjectId(activeSalesDay.id) ?? undefined },
      { $set: { status: 'CLOSED', closedAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!closed) throw new Error('Record to update not found.');
    const salesDay = fromDb('SalesDay', closed);

    return NextResponse.json({
      success: true,
      salesDay,
      message: 'Sales day closed. The next order will start a new sales day.',
    });
  } catch (error) {
    console.error('Close sales day error:', error);
    return NextResponse.json({ error: 'Failed to close sales day' }, { status: 500 });
  }
}
