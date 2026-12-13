/**
 *   npx tsx scripts/split-appetizers.ts
 */
import { collection, newDoc, touched } from '../src/lib/db';
import { closeDb, loadEnv } from './ensure-indexes';

loadEnv();

async function upsertCategory(name: string, slug: string, sortOrder: number) {
  const categories = await collection('Category');
  const { _id, createdAt, description, image } = newDoc('Category', { name, slug, sortOrder });
  const category = await categories.findOneAndUpdate(
    { slug },
    {
      $set: { name, sortOrder, active: true, ...touched('Category') },
      $setOnInsert: { _id, slug, description, image, createdAt },
    },
    { upsert: true, returnDocument: 'after' },
  );
  if (!category) throw new Error(`Category ${slug} could not be saved`);
  return category;
}

async function main() {
  const [wings, nuggets, fries] = await Promise.all([
    upsertCategory('Wings', 'wings', 8),
    upsertCategory('Nuggets', 'nuggets', 9),
    upsertCategory('Fries', 'fries', 10),
  ]);

  const products = await collection('Product');
  const moveCategory = (prefix: string, categoryId: typeof wings._id) =>
    products.updateMany(
      { SKU: { $regex: `^${prefix}` } },
      { $set: { categoryId, ...touched('Product') } },
    );

  const simpleFriesInsert = newDoc('Product', {
    name: 'Simple Fries',
    SKU: 'FRIE-001',
    basePrice: 300,
    categoryId: fries._id,
    isPizza: false,
  });
  const [wingsResult, nuggetsResult, friesResult] = await Promise.all([
    moveCategory('WING-', wings._id),
    moveCategory('NUGG-', nuggets._id),
    moveCategory('FRIE-', fries._id),
    products.findOneAndUpdate(
      { SKU: 'FRIE-001' },
      {
        $set: {
          name: 'Simple Fries',
          basePrice: 300,
          categoryId: fries._id,
          isPizza: false,
          active: true,
          ...touched('Product'),
        },
        $setOnInsert: {
          _id: simpleFriesInsert._id,
          SKU: simpleFriesInsert.SKU,
          description: simpleFriesInsert.description,
          image: simpleFriesInsert.image,
          costPrice: simpleFriesInsert.costPrice,
          stock: simpleFriesInsert.stock,
          minStock: simpleFriesInsert.minStock,
          createdAt: simpleFriesInsert.createdAt,
        },
      },
      { upsert: true },
    ),
  ]);

  const categories = await collection('Category');
  const oldCategory = await categories.findOne({ slug: 'appetizers' });
  if (oldCategory && (await products.countDocuments({ categoryId: oldCategory._id })) === 0) {
    await categories.deleteOne({ _id: oldCategory._id });
  }

  console.log(
    `Moved ${wingsResult.matchedCount} wings, ${nuggetsResult.matchedCount} nuggets, and ${friesResult.matchedCount} fries. Restored Simple Fries and removed Mayo Fries.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
