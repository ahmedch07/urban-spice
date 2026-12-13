import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/types';
import {
  collection,
  isDuplicateKeyError,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type UserDoc,
} from '@/lib/db';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { flag, objectId, parseBody } from '@/lib/validation';
import { createEmployeeFormSchema, editEmployeeFormSchema } from '@/lib/schemas/forms';

/** Any profile field may be sent; an empty password keeps the current one. */
const updateEmployeeSchema = editEmployeeFormSchema
  .partial()
  .extend({ id: objectId('employee id'), active: flag.optional() });

/** Fields returned after creating or updating an employee. */
const EMPLOYEE_PROJECTION = { name: 1, email: 1, role: 1, active: 1 } as const;

function employeeSummary(doc: Pick<UserDoc, '_id' | 'name' | 'email' | 'role' | 'active'>) {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    email: doc.email,
    role: doc.role ?? 'CASHIER',
    active: doc.active ?? true,
  };
}

/** Orders keep a required link to the user who took them, so such users cannot be deleted. */
const USER_HAS_ORDERS =
  'This employee has orders and cannot be deleted. Deactivate the account instead.';

async function createSafeAuditLog(
  userId: string,
  userName: string,
  action: string,
  details: string,
) {
  try {
    const id = userId ? toObjectId(userId) : null;
    if (userId && !id) throw new Error(`Malformed ObjectID: ${userId}`);
    const users = await collection('User');
    const userExists = id ? await users.findOne({ _id: id }, { projection: { _id: 1 } }) : null;
    const auditLogs = await collection('AuditLog');
    await auditLogs.insertOne(
      newDoc('AuditLog', {
        userId: userExists ? id : null,
        userName: userName || 'Admin',
        action,
        details,
      }),
    );
  } catch (err) {
    console.warn('Audit log creation skipped:', err);
  }
}

export async function GET() {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const users = await collection('User');
    const docs = await users
      .find({}, { projection: { name: 1, email: 1, phone: 1, role: 1, active: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .toArray();

    const orders = await collection('Order');
    const counts = await orders
      .aggregate<{ _id: UserDoc['_id']; count: number }>([
        { $match: { userId: { $in: docs.map((d) => d._id) } } },
        { $group: { _id: '$userId', count: { $sum: 1 } } },
      ])
      .toArray();
    const countByUser = new Map(counts.map((c) => [c._id.toHexString(), c.count]));

    const employees = docs.map((doc) => ({
      id: doc._id.toHexString(),
      name: doc.name,
      email: doc.email,
      phone: doc.phone ?? null,
      role: doc.role ?? 'CASHIER',
      active: doc.active ?? true,
      createdAt: doc.createdAt,
      _count: { orders: countByUser.get(doc._id.toHexString()) ?? 0 },
    }));

    return NextResponse.json({ employees });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch employees' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, createEmployeeFormSchema);
    if (!parsed.ok) return parsed.response;
    const { name, email, phone, password, role } = parsed.data;

    const users = await collection('User');
    const existing = await users.findOne({ email }, { projection: { _id: 1 } });
    if (existing) {
      return NextResponse.json({ error: 'User email already exists' }, { status: 400 });
    }

    const hashedPassword = await hashPassword(password);
    const doc = newDoc('User', {
      name,
      email,
      phone: phone || null,
      password: hashedPassword,
      role,
      active: true,
    });
    await users.insertOne(doc);
    const newEmployee = employeeSummary(doc);

    await createSafeAuditLog(
      session.userId,
      session.name,
      'CREATE_EMPLOYEE',
      `Created employee ${newEmployee.name} (${newEmployee.role})`,
    );

    return NextResponse.json({ success: true, employee: newEmployee });
  } catch (error) {
    console.error('Create employee error:', error);
    if (isDuplicateKeyError(error)) {
      return NextResponse.json({ error: 'User email already exists' }, { status: 400 });
    }
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to create employee') },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsed = await parseBody(request, updateEmployeeSchema);
    if (!parsed.ok) return parsed.response;
    const { id, name, email, phone, role, active, password } = parsed.data;

    const dataToUpdate: Partial<
      Pick<UserDoc, 'name' | 'email' | 'phone' | 'role' | 'active' | 'password'>
    > = { name, phone, role, active, email };

    if (password) {
      dataToUpdate.password = await hashPassword(password);
    }

    const users = await collection('User');
    const userId = toObjectId(id);
    let existingUser = userId
      ? await users.findOne({ _id: userId }, { projection: { _id: 1 } })
      : null;
    if (!existingUser && email) {
      existingUser = await users.findOne({ email }, { projection: { _id: 1 } });
    }

    if (!existingUser) {
      return NextResponse.json(
        { error: 'Employee account not found. Please refresh the page.' },
        { status: 404 },
      );
    }

    // Leave fields that were not sent unchanged (instead of storing null).
    const $set: Partial<UserDoc> = { ...touched('User') };
    for (const [key, value] of Object.entries(dataToUpdate)) {
      if (value !== undefined) Object.assign($set, { [key]: value });
    }
    const updatedDoc = await users.findOneAndUpdate(
      { _id: existingUser._id },
      { $set },
      { returnDocument: 'after', projection: EMPLOYEE_PROJECTION },
    );
    if (!updatedDoc) {
      return NextResponse.json(
        { error: 'Employee account not found. Please refresh the page.' },
        { status: 404 },
      );
    }
    const updated = employeeSummary(updatedDoc);

    await createSafeAuditLog(
      session.userId,
      session.name,
      'UPDATE_EMPLOYEE',
      `Updated employee ${updated.name} profile/role`,
    );

    return NextResponse.json({ success: true, employee: updated });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return NextResponse.json(
        { error: 'This email is already taken by another account' },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update employee') },
      { status: 500 },
    );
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
      return NextResponse.json({ error: 'Employee ID required' }, { status: 400 });
    }

    const users = await collection('User');
    const totalUsers = await users.countDocuments();
    if (totalUsers <= 1) {
      return NextResponse.json(
        { error: 'System must have at least one active user account.' },
        { status: 400 },
      );
    }

    const userId = toObjectId(id);
    const userToDelete = userId ? await users.findOne({ _id: userId }) : null;
    if (!userId || !userToDelete) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    // Order.userId is a required relation (RESTRICT); audit logs keep their text but lose the link (SET NULL).
    await withTransaction(async (session) => {
      const orders = await collection('Order');
      if (await orders.countDocuments({ userId }, { session, limit: 1 })) {
        throw new Error(USER_HAS_ORDERS);
      }
      const auditLogs = await collection('AuditLog');
      await auditLogs.updateMany({ userId }, { $set: { userId: null } }, { session });
      await users.deleteOne({ _id: userId }, { session });
    });

    await createSafeAuditLog(
      session.userId,
      session.name,
      'DELETE_EMPLOYEE',
      `Deleted employee account ${userToDelete.name} (${userToDelete.email})`,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to delete employee') },
      { status: 500 },
    );
  }
}
