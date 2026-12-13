import { NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  groupBy,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { z } from 'zod';
import {
  money,
  objectId,
  optionalMoney,
  optionalText,
  parseBody,
  requiredText,
} from '@/lib/validation';

const createItemSchema = z.object({
  actionType: z.literal('CREATE_ITEM'),
  name: requiredText('Name', 120),
  SKU: requiredText('SKU', 60),
  unit: requiredText('Unit', 30),
  // The form sends `currentStock`; `quantity` is the older name for the same value.
  currentStock: optionalMoney('Current stock'),
  quantity: optionalMoney('Quantity'),
  minStock: optionalMoney('Min stock'),
  costPerUnit: optionalMoney('Cost per unit'),
  supplier: optionalText(120),
  notes: optionalText(300),
});

const stockTransactionSchema = z.object({
  actionType: z.literal('STOCK_TRANSACTION'),
  inventoryItemId: objectId('inventory item id'),
  type: z.enum(['ADD', 'PURCHASE', 'RETURN', 'REMOVE', 'WASTE', 'ADJUSTMENT']).default('ADD'),
  quantity: money('Quantity'),
  notes: optionalText(300),
});

const inventoryActionSchema = z.discriminatedUnion('actionType', [
  createItemSchema,
  stockTransactionSchema,
]);

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const inventoryItems = await collection('InventoryItem');
    const docs = await inventoryItems.find().sort({ name: 1 }).toArray();

    // Latest 10 transactions per item.
    const inventoryTransactions = await collection('InventoryTransaction');
    const transactionDocs = await inventoryTransactions
      .find({ inventoryItemId: { $in: docs.map((doc) => doc._id) } })
      .sort({ createdAt: -1 })
      .toArray();
    const transactionsByItem = groupBy(transactionDocs, (t) => t.inventoryItemId.toHexString());

    const items = docs.map((doc) => ({
      ...fromDb('InventoryItem', doc),
      transactions: (transactionsByItem.get(doc._id.toHexString()) ?? [])
        .slice(0, 10)
        .map((t) => fromDb('InventoryTransaction', t)),
    }));
    return NextResponse.json({ items });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch inventory' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, inventoryActionSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    // Create new raw ingredient item
    if (body.actionType === 'CREATE_ITEM') {
      const { name, SKU, unit, minStock, costPerUnit, supplier, notes } = body;
      const quantity = body.currentStock ?? body.quantity ?? 0;
      const inventoryItems = await collection('InventoryItem');
      const itemDoc = newDoc('InventoryItem', {
        name,
        SKU,
        unit,
        currentStock: quantity,
        minStock: minStock ?? 10,
        costPerUnit: costPerUnit ?? 0,
        supplier: supplier || null,
      });
      await inventoryItems.insertOne(itemDoc);
      const newItem = fromDb('InventoryItem', itemDoc);

      if (quantity > 0) {
        const inventoryTransactions = await collection('InventoryTransaction');
        await inventoryTransactions.insertOne(
          newDoc('InventoryTransaction', {
            inventoryItemId: itemDoc._id,
            type: 'ADD',
            quantity,
            notes: notes || 'Initial stock entry',
            createdBy: session.name,
          }),
        );
      }

      const auditLogs = await collection('AuditLog');
      await auditLogs.insertOne(
        newDoc('AuditLog', {
          userId: session.userId,
          userName: session.name,
          action: 'CREATE_INVENTORY_ITEM',
          details: `Created inventory item ${newItem.name} (${newItem.unit})`,
        }),
      );

      return NextResponse.json({ success: true, item: newItem });
    }

    // Stock transaction (ADD, REMOVE, ADJUSTMENT, PURCHASE, WASTE, RETURN)
    if (body.actionType === 'STOCK_TRANSACTION') {
      const { inventoryItemId, quantity: qty, type, notes } = body;
      const itemId = toObjectId(inventoryItemId);
      if (!itemId) throw new Error(`Malformed ObjectID: ${inventoryItemId}`);
      const inventoryItems = await collection('InventoryItem');
      const itemDoc = await inventoryItems.findOne({ _id: itemId });
      const item = itemDoc ? fromDb('InventoryItem', itemDoc) : null;
      if (!item) {
        return NextResponse.json({ error: 'Inventory item not found' }, { status: 404 });
      }

      let newStock = item.currentStock;

      if (type === 'ADD' || type === 'PURCHASE' || type === 'RETURN') {
        newStock += qty;
      } else if (type === 'REMOVE' || type === 'WASTE') {
        newStock = Math.max(0, newStock - qty);
      } else if (type === 'ADJUSTMENT') {
        newStock = qty;
      }

      const updated = await withTransaction(async (tx) => {
        const updatedItem = await inventoryItems.findOneAndUpdate(
          { _id: itemId },
          { $set: { currentStock: newStock, ...touched('InventoryItem') } },
          { returnDocument: 'after', session: tx },
        );
        if (!updatedItem) throw new Error('Inventory item not found');
        const inventoryTransactions = await collection('InventoryTransaction');
        await inventoryTransactions.insertOne(
          newDoc('InventoryTransaction', {
            inventoryItemId: itemId,
            type,
            quantity: qty,
            notes: notes || null,
            createdBy: session.name,
          }),
          { session: tx },
        );
        const auditLogs = await collection('AuditLog');
        await auditLogs.insertOne(
          newDoc('AuditLog', {
            userId: session.userId,
            userName: session.name,
            action: `INVENTORY_${type}`,
            details: `${type} ${qty} ${item.unit} for ${item.name}. New Stock: ${newStock}`,
          }),
          { session: tx },
        );
        return updatedItem;
      });

      return NextResponse.json({ success: true, item: fromDb('InventoryItem', updated) });
    }

    return NextResponse.json({ error: 'Invalid action type' }, { status: 400 });
  } catch (error) {
    console.error('Inventory error:', error);
    return NextResponse.json({ error: 'Failed to process inventory request' }, { status: 500 });
  }
}
