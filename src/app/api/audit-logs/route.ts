import { NextResponse } from 'next/server';
import { collection, fromDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const auditLogs = await collection('AuditLog');
    const docs = await auditLogs.find().sort({ createdAt: -1 }).limit(100).toArray();
    const logs = docs.map((doc) => fromDb('AuditLog', doc));

    return NextResponse.json({ logs });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch audit logs' }, { status: 500 });
  }
}
