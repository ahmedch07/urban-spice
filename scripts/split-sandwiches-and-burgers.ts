/**
 *   npx tsx scripts/split-sandwiches-and-burgers.ts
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
  const sandwiches = await upsertCategory('Sandwiches', 'sandwiches', 6);
  const burgers = await upsertCategory('Burgers', 'burgers', 7);
  const products = await collection('Product');
  const sandwichResult = await products.updateMany(
    { SKU: { $regex: '^SAND-' } },
    { $set: { categoryId: sandwiches._id, ...touched('Product') } },
  );
  const burgerResult = await products.updateMany(
    { SKU: { $regex: '^BURG-' } },
    { $set: { categoryId: burgers._id, ...touched('Product') } },
  );
  const categories = await collection('Category');
  const oldCategory = await categories.findOne({ slug: 'sandwiches-burgers' });
  if (oldCategory && (await products.countDocuments({ categoryId: oldCategory._id })) === 0) {
    await categories.deleteOne({ _id: oldCategory._id });
  }
  console.log(
    `Moved ${sandwichResult.matchedCount} sandwiches and ${burgerResult.matchedCount} burgers into separate categories.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
