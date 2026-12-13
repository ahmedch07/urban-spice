import { NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import {
  collection,
  fromDb,
  toObjectId,
  toPlain,
  type CategoryDoc,
  type ProductDoc,
} from '@/lib/db';
import { requireUser } from '@/lib/api-auth';

/** Case-sensitive substring match on the literal text. */
function contains(text: string): { $regex: string } {
  return { $regex: text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') };
}

type CategorySummary = Pick<CategoryDoc, '_id' | 'name' | 'slug' | 'sortOrder'>;

export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('categoryId');
    const search = searchParams.get('search');

    const whereClause: Filter<ProductDoc> = { active: true };

    if (categoryId && categoryId !== 'all') {
      const categoryOid = toObjectId(categoryId);
      // Malformed ids end in the 500 below.
      if (!categoryOid) throw new Error(`Malformed category id: ${categoryId}`);
      whereClause.categoryId = categoryOid;
    }

    if (search) {
      whereClause.$or = [
        { name: contains(search) },
        { SKU: contains(search) },
        { description: contains(search) },
      ];
    }

    // orderBy category.sortOrder, then name: join the category in the pipeline so the sort runs in MongoDB.
    const rows = await (
      await collection('Product')
    )
      .aggregate<ProductDoc & { category: CategorySummary[] }>([
        { $match: whereClause },
        {
          $lookup: {
            from: 'Category',
            localField: 'categoryId',
            foreignField: '_id',
            as: 'category',
            pipeline: [{ $project: { _id: 1, name: 1, slug: 1, sortOrder: 1 } }],
          },
        },
        { $addFields: { _categorySortOrder: { $first: '$category.sortOrder' } } },
        { $sort: { _categorySortOrder: 1, name: 1 } },
        { $project: { _categorySortOrder: 0 } },
      ])
      .toArray();

    const products = rows.map(({ category, ...product }) => ({
      ...fromDb('Product', product),
      category: category[0] ? toPlain(category[0]) : null,
    }));

    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}
