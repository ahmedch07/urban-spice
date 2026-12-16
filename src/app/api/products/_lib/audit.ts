import { collection, newDoc, toObjectId } from '@/lib/db';
import { logger } from '@/lib/logger';

/** Audit log entry that never fails the request (unknown user → userId null). */
export async function createSafeAuditLog(
  userId: string | undefined,
  userName: string | undefined,
  action: string,
  details: string,
): Promise<void> {
  try {
    let userExists = false;
    if (userId) {
      const oid = toObjectId(userId);
      // A malformed user id skips the log entry.
      if (!oid) throw new Error(`Malformed user id ${userId}`);
      userExists =
        (await (await collection('User')).countDocuments({ _id: oid }, { limit: 1 })) > 0;
    }
    await (
      await collection('AuditLog')
    ).insertOne(
      newDoc('AuditLog', {
        userId: userExists ? userId : null,
        userName: userName || 'Admin',
        action,
        details,
      }),
    );
  } catch (err) {
    logger.warn('Audit log skipped', err);
  }
}
