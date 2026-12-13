import type { ClientSession, ObjectId } from 'mongodb';
import { collection } from '@/lib/db';

/**
 * What happens to linked documents when products are deleted:
 * OrderItem.productId SET NULL, Recipe CASCADE (→ RecipeIngredient CASCADE).
 * Call inside withTransaction, after or before removing the products themselves.
 */
export async function cascadeProductDelete(
  productIds: ObjectId[],
  session: ClientSession,
): Promise<void> {
  if (productIds.length === 0) return;
  const [orderItems, recipes, recipeIngredients] = await Promise.all([
    collection('OrderItem'),
    collection('Recipe'),
    collection('RecipeIngredient'),
  ]);

  await orderItems.updateMany(
    { productId: { $in: productIds } },
    { $set: { productId: null } },
    { session },
  );

  const recipeIds = (
    await recipes
      .find({ productId: { $in: productIds } }, { projection: { _id: 1 }, session })
      .toArray()
  ).map((r) => r._id);
  if (recipeIds.length > 0) {
    await recipeIngredients.deleteMany({ recipeId: { $in: recipeIds } }, { session });
    await recipes.deleteMany({ _id: { $in: recipeIds } }, { session });
  }
}
