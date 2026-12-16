import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/api-auth';
import { collection, fromDb } from '@/lib/db';

export async function GET() {
  try {
    const auth = await requireUser(['ADMIN']);
    if (!auth.ok) return auth.response;

    const auditLogs = await collection('AuditLog');
    const docs = await auditLogs.find().sort({ createdAt: -1 }).limit(100).toArray();
    const logs = docs.map((doc) => fromDb('AuditLog', doc));

    return NextResponse.json({ logs });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch audit logs' }, { status: 500 });
  }
}
