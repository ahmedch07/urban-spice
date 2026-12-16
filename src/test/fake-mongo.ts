import { ObjectId } from 'mongodb';

/*
 * An in-memory stand-in for the MongoDB driver, for route tests.
 *
 * Supports what the order routes use: find/findOne (sort, skip, limit),
 * countDocuments, insertOne/insertMany, updateOne/updateMany,
 * findOneAndUpdate (upsert), deleteOne/deleteMany; filters with equality,
 * $in, $nin, $ne, $gt(e), $lt(e), $regex, $exists, $or, $and; updates with
 * $set, $inc, $setOnInsert, $unset. Projections are ignored (whole documents
 * come back). `transaction` rolls every collection back when its callback throws,
 * as a MongoDB transaction does.
 */

type Doc = Record<string, unknown> & { _id?: unknown };
type Filter = Record<string, unknown>;
type Update = {
  $set?: Doc;
  $inc?: Record<string, number>;
  $setOnInsert?: Doc;
  $unset?: Record<string, unknown>;
};

const isOperatorObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !(value instanceof ObjectId) &&
  !(value instanceof Date) &&
  !(value instanceof RegExp) &&
  !Array.isArray(value) &&
  Object.keys(value).some((key) => key.startsWith('$'));

function same(a: unknown, b: unknown): boolean {
  if (a instanceof ObjectId || b instanceof ObjectId)
    return a instanceof ObjectId && b instanceof ObjectId && a.equals(b);
  if (a instanceof Date || b instanceof Date)
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  if ((a === undefined || a === null) && (b === undefined || b === null)) return true;
  return a === b;
}

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  const left = a instanceof Date ? a.getTime() : a instanceof ObjectId ? a.toHexString() : a;
  const right = b instanceof Date ? b.getTime() : b instanceof ObjectId ? b.toHexString() : b;
  return (left as number) < (right as number) ? -1 : (left as number) > (right as number) ? 1 : 0;
}

function matchesValue(actual: unknown, condition: unknown): boolean {
  if (condition instanceof RegExp) return typeof actual === 'string' && condition.test(actual);
  if (!isOperatorObject(condition)) return same(actual, condition);
  return Object.entries(condition).every(([op, arg]) => {
    switch (op) {
      case '$in':
        return (arg as unknown[]).some((v) => same(actual, v));
      case '$nin':
        return !(arg as unknown[]).some((v) => same(actual, v));
      case '$ne':
        return !same(actual, arg);
      case '$gt':
        return actual !== undefined && actual !== null && compare(actual, arg) > 0;
      case '$gte':
        return actual !== undefined && actual !== null && compare(actual, arg) >= 0;
      case '$lt':
        return actual !== undefined && actual !== null && compare(actual, arg) < 0;
      case '$lte':
        return actual !== undefined && actual !== null && compare(actual, arg) <= 0;
      case '$exists':
        return (actual !== undefined) === Boolean(arg);
      case '$regex': {
        const flags = (condition.$options as string | undefined) ?? '';
        return typeof actual === 'string' && new RegExp(arg as string, flags).test(actual);
      }
      case '$options':
        return true;
      default:
        throw new Error(`fake-mongo: unsupported operator ${op}`);
    }
  });
}

export function matches(doc: Doc, filter: Filter = {}): boolean {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$or') return (condition as Filter[]).some((f) => matches(doc, f));
    if (key === '$and') return (condition as Filter[]).every((f) => matches(doc, f));
    return matchesValue(doc[key], condition);
  });
}

function applyUpdate(doc: Doc, update: Update, inserting: boolean): Doc {
  const next: Doc = { ...doc };
  if (inserting) Object.assign(next, update.$setOnInsert ?? {});
  Object.assign(next, update.$set ?? {});
  for (const [key, by] of Object.entries(update.$inc ?? {}))
    next[key] = Number(next[key] ?? 0) + by;
  for (const key of Object.keys(update.$unset ?? {})) delete next[key];
  return next;
}

function sortDocs(docs: Doc[], sort?: Record<string, 1 | -1>) {
  if (!sort) return docs;
  return [...docs].sort((a, b) => {
    for (const [key, direction] of Object.entries(sort)) {
      const result = compare(a[key], b[key]) * direction;
      if (result !== 0) return result;
    }
    return 0;
  });
}

interface FindOptions {
  sort?: Record<string, 1 | -1>;
  skip?: number;
  limit?: number;
}

class FakeCursor {
  constructor(
    private readonly load: () => Doc[],
    private options: FindOptions = {},
  ) {}
  sort(sort: Record<string, 1 | -1>) {
    this.options.sort = sort;
    return this;
  }
  skip(skip: number) {
    this.options.skip = skip;
    return this;
  }
  limit(limit: number) {
    this.options.limit = limit;
    return this;
  }
  project() {
    return this;
  }
  async toArray() {
    const sorted = sortDocs(this.load(), this.options.sort);
    const start = this.options.skip ?? 0;
    return sorted.slice(start, this.options.limit ? start + this.options.limit : undefined);
  }
}

export class FakeCollection {
  docs: Doc[] = [];

  find(filter: Filter = {}, options: FindOptions = {}) {
    return new FakeCursor(() => this.docs.filter((doc) => matches(doc, filter)), { ...options });
  }

  async findOne(filter: Filter = {}, options: FindOptions = {}) {
    const [doc] = await this.find(filter, { sort: options.sort, limit: 1 }).toArray();
    return doc ?? null;
  }

  async countDocuments(filter: Filter = {}) {
    return this.docs.filter((doc) => matches(doc, filter)).length;
  }

  async insertOne(doc: Doc) {
    const stored = { ...doc, _id: doc._id ?? new ObjectId() };
    if (this.docs.some((existing) => same(existing._id, stored._id)))
      throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
    this.docs.push(stored);
    return { acknowledged: true, insertedId: stored._id };
  }

  async insertMany(docs: Doc[]) {
    for (const doc of docs) await this.insertOne(doc);
    return { acknowledged: true, insertedCount: docs.length };
  }

  async updateOne(filter: Filter, update: Update) {
    const index = this.docs.findIndex((doc) => matches(doc, filter));
    if (index === -1) return { matchedCount: 0, modifiedCount: 0 };
    this.docs[index] = applyUpdate(this.docs[index], update, false);
    return { matchedCount: 1, modifiedCount: 1 };
  }

  async updateMany(filter: Filter, update: Update) {
    let count = 0;
    this.docs = this.docs.map((doc) => {
      if (!matches(doc, filter)) return doc;
      count += 1;
      return applyUpdate(doc, update, false);
    });
    return { matchedCount: count, modifiedCount: count };
  }

  async findOneAndUpdate(
    filter: Filter,
    update: Update,
    options: FindOptions & { upsert?: boolean; returnDocument?: 'before' | 'after' } = {},
  ) {
    const existing = await this.findOne(filter, options);
    if (existing) {
      const index = this.docs.indexOf(existing);
      this.docs[index] = applyUpdate(existing, update, false);
      return options.returnDocument === 'after' ? this.docs[index] : existing;
    }
    if (!options.upsert) return null;
    const seed: Doc = {};
    for (const [key, value] of Object.entries(filter))
      if (!key.startsWith('$') && !isOperatorObject(value)) seed[key] = value;
    const created = applyUpdate(seed, update, true);
    await this.insertOne(created);
    const stored = this.docs[this.docs.length - 1];
    return options.returnDocument === 'after' ? stored : null;
  }

  async deleteOne(filter: Filter) {
    const index = this.docs.findIndex((doc) => matches(doc, filter));
    if (index === -1) return { deletedCount: 0 };
    this.docs.splice(index, 1);
    return { deletedCount: 1 };
  }

  async deleteMany(filter: Filter) {
    const before = this.docs.length;
    this.docs = this.docs.filter((doc) => !matches(doc, filter));
    return { deletedCount: before - this.docs.length };
  }

  async createIndex() {
    return 'ok';
  }
}

export class FakeDb {
  private collections = new Map<string, FakeCollection>();

  collection(name: string) {
    let found = this.collections.get(name);
    if (!found) {
      found = new FakeCollection();
      this.collections.set(name, found);
    }
    return found;
  }

  /** Puts documents straight into a collection (test data). */
  insert(name: string, ...docs: object[]) {
    this.collection(name).docs.push(...(docs as Doc[]));
  }

  /** Every document of a collection (for assertions). */
  all(name: string) {
    return this.collection(name).docs;
  }

  /** Runs `fn` like `withTransaction`: on a throw, every collection is put back as it was. */
  async transaction<T>(fn: (session: unknown) => Promise<T>): Promise<T> {
    const snapshot = new Map(
      [...this.collections].map(([name, c]) => [name, c.docs.map((doc) => ({ ...doc }))]),
    );
    try {
      return await fn({ fake: true });
    } catch (error) {
      for (const [name, c] of this.collections) c.docs = snapshot.get(name) ?? [];
      throw error;
    }
  }
}
