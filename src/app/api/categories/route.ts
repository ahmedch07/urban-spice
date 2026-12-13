import { NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  isDuplicateKeyError,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type CategoryDoc,
} from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { requireUser } from '@/lib/api-auth';
import { cascadeProductDelete } from '@/app/api/products/_lib/cascade';
import { z } from 'zod';
import {
  flag,
  objectId,
  optionalCount,
  optionalText,
  parseBody,
  requiredText,
} from '@/lib/validation';

const toSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const categoryFields = {
  name: requiredText('Category name', 80),
  slug: optionalText(80),
  description: optionalText(500),
  image: optionalText(1000),
  sortOrder: optionalCount('Sort order'),
};
const createCategorySchema = z.object(categoryFields);
const updateCategorySchema = z.object({
  ...categoryFields,
  id: objectId('category id'),
  name: categoryFields.name.optional(),
  active: flag.optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const categories = await (
      await collection('Category')
    )
      .find({})
      .sort({ sortOrder: 1 })
      .toArray();
    return NextResponse.json({ categories: categories.map((c) => fromDb('Category', c)) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, createCategorySchema);
    if (!parsed.ok) return parsed.response;
    const { name, slug, description, image, sortOrder } = parsed.data;

    const finalSlug = toSlug(slug || name);

    const doc = newDoc('Category', {
      name,
      slug: finalSlug,
      description: description || null,
      image: image || null,
      sortOrder: sortOrder ?? 0,
    });
    await (await collection('Category')).insertOne(doc);

    return NextResponse.json({ success: true, category: fromDb('Category', doc) });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        { error: 'A category with this name or slug already exists' },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: 'Failed to create category' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || (session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateCategorySchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, slug, description, image, active, sortOrder } = parsed.data;
    const categoryId = toObjectId(id);
    if (!categoryId) throw new Error(`Malformed category id: ${id}`);

    const updateData: Partial<CategoryDoc> = { ...touched('Category') };
    if (name !== undefined) updateData.name = name;
    if (slug) updateData.slug = toSlug(slug);
    if (description !== undefined) updateData.description = description || null;
    if (image !== undefined) updateData.image = image || null;
    if (active !== undefined) updateData.active = active;
    if (sortOrder !== undefined) updateData.sortOrder = sortOrder;

    const category = await (
      await collection('Category')
    ).findOneAndUpdate({ _id: categoryId }, { $set: updateData }, { returnDocument: 'after' });
    if (!category) return NextResponse.json({ error: 'Category not found' }, { status: 404 });

    return NextResponse.json({ success: true, category: fromDb('Category', category) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Category ID is required' }, { status: 400 });
    }

    const categoryId = toObjectId(id);
    if (!categoryId) throw new Error(`Malformed category id: ${id}`);

    await withTransaction(async (txn) => {
      const deleted = await (
        await collection('Category')
      ).findOneAndDelete({ _id: categoryId }, { session: txn });
      if (!deleted) throw new Error('No record was found for a delete.');

      // Category → Product is ON DELETE CASCADE, and each product carries its own actions.
      const products = await collection('Product');
      const productIds = (
        await products.find({ categoryId }, { projection: { _id: 1 }, session: txn }).toArray()
      ).map((p) => p._id);
      if (productIds.length > 0) {
        await cascadeProductDelete(productIds, txn);
        await products.deleteMany({ _id: { $in: productIds } }, { session: txn });
      }
    });

    return NextResponse.json({ success: true, message: 'Category deleted successfully' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete category' }, { status: 500 });
  }
}
