/**
 * Starts everything the browser tests run against, and tears it down again:
 *
 *  1. a throwaway local MongoDB (a one-node replica set, as orders use
 *     transactions) in a temporary folder that is deleted afterwards;
 *  2. the real menu from scripts/seed.ts, plus an open store;
 *  3. a production build of the app on port 3100, pointed at that database.
 *
 * The live database is never touched: DATABASE_URL is replaced for every step
 * and the script refuses to go on unless it points at this machine.
 * Playwright runs it (see playwright.config.ts). E2E_REUSE_BUILD=1 skips the
 * build when one already exists.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MongoClient } from 'mongodb';

const MONGO_PORT = 27027;
const APP_PORT = 3100;
const DATABASE_URL = `mongodb://127.0.0.1:${MONGO_PORT}/urban-spice-e2e?replicaSet=rs0`;

if (new URL(DATABASE_URL).hostname !== '127.0.0.1') {
  throw new Error('Browser tests must run against a local database only.');
}

const env = {
  ...process.env,
  DATABASE_URL,
  JWT_SECRET: 'e2e-only-secret-not-used-anywhere-else-0123456789',
  NEXT_TELEMETRY_DISABLED: '1',
};

const children: ChildProcess[] = [];
const dbPath = mkdtempSync(join(tmpdir(), 'urban-spice-e2e-'));

function cleanUp() {
  for (const child of children.reverse()) child.kill('SIGTERM');
  setTimeout(() => rmSync(dbPath, { recursive: true, force: true }), 500);
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    cleanUp();
    setTimeout(() => process.exit(0), 1000);
  });
}

function start(command: string, args: string[], quiet = false) {
  const child = spawn(command, args, { env, stdio: quiet ? 'ignore' : 'inherit' });
  children.push(child);
  return child;
}

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: 'inherit' });
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} ${args.join(' ')} exited ${code}`)),
    );
  });
}

async function startMongo() {
  start(
    'mongod',
    [
      '--replSet',
      'rs0',
      '--port',
      String(MONGO_PORT),
      '--bind_ip',
      '127.0.0.1',
      '--dbpath',
      dbPath,
    ],
    true,
  );

  const client = new MongoClient(`mongodb://127.0.0.1:${MONGO_PORT}/?directConnection=true`, {
    serverSelectionTimeoutMS: 1000,
  });
  for (let attempt = 0; ; attempt++) {
    try {
      await client.connect();
      break;
    } catch (error) {
      if (attempt > 30) throw error;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  const admin = client.db('admin');
  await admin.command({
    replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: `127.0.0.1:${MONGO_PORT}` }] },
  });
  for (let attempt = 0; ; attempt++) {
    const hello = await admin.command({ hello: 1 });
    if (hello.isWritablePrimary) break;
    if (attempt > 60) throw new Error('Local MongoDB did not become primary.');
    await new Promise((r) => setTimeout(r, 500));
  }
  await client.close();
}

try {
  await startMongo();
  await run('npx', ['tsx', 'scripts/seed.ts']);
  await run('npx', ['tsx', 'e2e/support/open-store.ts']);
  if (!(process.env.E2E_REUSE_BUILD && existsSync('.next/BUILD_ID'))) {
    await run('npx', ['next', 'build']);
  }
  const app = start('npx', ['next', 'start', '--port', String(APP_PORT)]);
  app.on('exit', (code) => {
    cleanUp();
    process.exit(code ?? 0);
  });
} catch (error) {
  console.error(error);
  cleanUp();
  setTimeout(() => process.exit(1), 1000);
}
