import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/types';
import { collection, newDoc, touched } from '@/lib/db';
import { requireUser, MANAGEMENT_ROLES } from '@/lib/api-auth';
import { z } from 'zod';
import { badRequest, parseBody } from '@/lib/validation';
import { logger } from '@/lib/logger';

const settingValue = z.union([z.string().max(5000), z.number().finite(), z.boolean(), z.null()]);
const settingsMap = z.record(
  z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[A-Za-z][A-Za-z0-9_]*$/, 'Invalid setting key'),
  settingValue,
);
/** The settings form sends `{ settings: {...} }`; older callers send the map itself. */
const saveSettingsSchema = z.union([
  z
    .object({ settings: settingsMap })
    .strict()
    .transform((body) => body.settings),
  settingsMap,
]);

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const storeSettings = await collection('StoreSetting');
    const settingsList = await storeSettings.find().toArray();
    const settingsMap: Record<string, string> = {};
    for (const item of settingsList) {
      settingsMap[item.key] = item.value;
    }
    return NextResponse.json({ settings: settingsMap });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireUser(MANAGEMENT_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const session = auth.user;
    const parsed = await parseBody(request, saveSettingsSchema);
    if (!parsed.ok) return parsed.response;
    const values = parsed.data;
    if (Object.keys(values).length === 0) return badRequest('No settings to save');

    const storeSettings = await collection('StoreSetting');
    for (const [key, value] of Object.entries(values)) {
      // No unique index on key in the database, so upsert by matching the key.
      const { _id, createdAt } = newDoc('StoreSetting', { key, value: String(value ?? '') });
      await storeSettings.findOneAndUpdate(
        { key },
        {
          $set: { value: String(value ?? ''), ...touched('StoreSetting') },
          $setOnInsert: { _id, key, createdAt },
        },
        { upsert: true },
      );
    }

    // Safely attempt audit log
    try {
      if (session?.userId) {
        const auditLogs = await collection('AuditLog');
        await auditLogs.insertOne(
          newDoc('AuditLog', {
            userId: session.userId,
            userName: session.name || 'Admin',
            action: 'UPDATE_STORE_SETTINGS',
            details: 'Updated store operational parameters and shop settings.',
          }),
        );
      }
    } catch (auditErr) {
      logger.warn('Audit log write skipped', auditErr);
    }

    return NextResponse.json({ success: true, message: 'Settings saved successfully' });
  } catch (error) {
    logger.error('Settings POST error', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to save settings') },
      { status: 500 },
    );
  }
}
