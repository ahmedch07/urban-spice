import { NextResponse } from 'next/server';
import { collection, fromDb, groupBy, type PizzaFlavorPriceDoc } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logger } from '@/lib/logger';

/**
 * Whole pizza configuration in one round trip.
 *   GET /api/pos/pizza-config         → active items only (ordering screens)
 *   GET /api/pos/pizza-config?all=1   → everything incl. inactive, flavor prices
 *                                       with their size (management screens)
 */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const includeInactive = new URL(request.url).searchParams.get('all') === '1';
  const activeOnly = includeInactive ? {} : { active: true };

  try {
    const [flavorDocs, sizeDocs, crustDocs, toppingDocs] = await Promise.all([
      collection('PizzaFlavor').then((c) => c.find(activeOnly).sort({ sortOrder: 1 }).toArray()),
      collection('PizzaSize').then((c) => c.find({}).sort({ sortOrder: 1 }).toArray()),
      collection('Crust').then((c) => c.find(activeOnly).sort({ name: 1 }).toArray()),
      collection('Topping').then((c) => c.find(activeOnly).sort({ name: 1 }).toArray()),
    ]);

    const priceDocs = await (
      await collection('PizzaFlavorPrice')
    )
      .find({ flavorId: { $in: flavorDocs.map((f) => f._id) } })
      .toArray();
    const pricesByFlavor = groupBy(priceDocs, (p) => p.flavorId.toHexString());

    const sizes = sizeDocs.map((s) => fromDb('PizzaSize', s));
    const sizesById = new Map(sizes.map((s) => [s.id, s]));

    const formatPrice = (p: PizzaFlavorPriceDoc) =>
      includeInactive
        ? { ...fromDb('PizzaFlavorPrice', p), size: sizesById.get(p.sizeId.toHexString()) ?? null }
        : { sizeId: p.sizeId.toHexString(), price: p.price };

    const flavors = flavorDocs.map((f) => ({
      ...fromDb('PizzaFlavor', f),
      flavorPrices: (pricesByFlavor.get(f._id.toHexString()) ?? []).map(formatPrice),
    }));

    return NextResponse.json({
      flavors,
      sizes,
      crusts: crustDocs.map((c) => fromDb('Crust', c)),
      toppings: toppingDocs.map((t) => fromDb('Topping', t)),
    });
  } catch (error) {
    logger.error('Pizza config error', error);
    return NextResponse.json({ error: 'Failed to fetch pizza configuration' }, { status: 500 });
  }
}
