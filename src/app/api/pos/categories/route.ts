import { NextResponse } from 'next/server';
import { collection, fromDb } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const categories = await (
      await collection('Category')
    )
      .find({ active: true })
      .sort({ sortOrder: 1 })
      .toArray();
    return NextResponse.json({ categories: categories.map((c) => fromDb('Category', c)) });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}
