import { MongoClient, type ClientSession, type Db } from 'mongodb';

/**
 * One MongoClient per server process. In dev, Next.js hot-reloads modules, so
 * the client promise is parked on globalThis to avoid opening a new
 * connection pool on every edit.
 */
const globalForMongo = globalThis as unknown as {
  mongoClientPromise?: Promise<MongoClient>;
};

function connect(): Promise<MongoClient> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL environment variable is not set');
  }
  const promise = new MongoClient(url).connect();
  // A failed connect must not stay cached, or every later request fails too.
  promise.catch(() => {
    if (globalForMongo.mongoClientPromise === promise) {
      globalForMongo.mongoClientPromise = undefined;
    }
  });
  return promise;
}

export function getMongoClient(): Promise<MongoClient> {
  if (!globalForMongo.mongoClientPromise) {
    globalForMongo.mongoClientPromise = connect();
  }
  return globalForMongo.mongoClientPromise;
}

/** The database named in DATABASE_URL's path (e.g. `/urban-spice`). */
export async function getDb(): Promise<Db> {
  return (await getMongoClient()).db();
}

/**
 * Run `fn` inside a MongoDB transaction. Atlas is a replica set, so
 * multi-document transactions are available. Pass the session to every
 * read and write inside `fn` (`{ session }`).
 */
export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const client = await getMongoClient();
  const session = client.startSession();
  try {
    let result: T | undefined;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result as T;
  } finally {
    await session.endSession();
  }
}
