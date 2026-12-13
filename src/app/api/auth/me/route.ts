import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { collection, toObjectId } from '@/lib/db';
import { isValidObjectId } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const session = await getCurrentUser();
    const userId = session && isValidObjectId(session.userId) ? toObjectId(session.userId) : null;
    if (!session || !session.userId || !userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const users = await collection('User');
    const doc = await users.findOne(
      { _id: userId },
      { projection: { name: 1, email: 1, role: 1, phone: 1, active: 1 } },
    );
    const user = doc
      ? {
          id: doc._id.toHexString(),
          name: doc.name,
          email: doc.email,
          role: doc.role ?? 'CASHIER',
          phone: doc.phone ?? null,
          active: doc.active ?? true,
        }
      : null;

    if (!user || !user.active) {
      return NextResponse.json({ error: 'User not found or inactive' }, { status: 401 });
    }

    const response = NextResponse.json({ user });
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    response.headers.set('Pragma', 'no-cache');
    return response;
  } catch (error) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
