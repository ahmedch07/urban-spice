import { ObjectId, type Collection, type Document } from 'mongodb';
import { getDb } from './client';
import { MODELS, type DocTypes, type ModelName } from './schema';

/** Typed handle to a collection, e.g. `await collection('Order')`. */
export async function collection<M extends ModelName>(name: M): Promise<Collection<DocTypes[M]>> {
  return (await getDb()).collection<DocTypes[M]>(name);
}

/** Parse a 24-hex id from a request. Returns null for anything else. */
export function toObjectId(id: unknown): ObjectId | null {
  if (id instanceof ObjectId) return id;
  if (typeof id === 'string' && ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id)) {
    return new ObjectId(id);
  }
  return null;
}

/** Like toObjectId, but for an optional reference: '' / null / undefined → null. */
export function toObjectIdOrNull(id: unknown): ObjectId | null {
  if (id === undefined || id === null || id === '') return null;
  return toObjectId(id);
}

/** Parse a list of ids, silently dropping invalid ones. */
export function toObjectIds(ids: unknown[]): ObjectId[] {
  return ids.map(toObjectId).filter((id): id is ObjectId => id !== null);
}

/** Document as the API sends it: `_id` → `id`, ObjectIds → hex strings. */
export type Plain<T> = T extends ObjectId
  ? string
  : T extends Date
    ? Date
    : T extends (infer U)[]
      ? Plain<U>[]
      : T extends object
        ? { [K in keyof T as K extends '_id' ? 'id' : K]: Plain<T[K]> }
        : T;

/** Convert a document (or array, or nested result) to its API shape. */
export function toPlain<T>(value: T): Plain<T> {
  return convert(value) as Plain<T>;
}

function convert(value: unknown): unknown {
  if (value instanceof ObjectId) return value.toHexString();
  if (value instanceof Date || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(convert);
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    out[key === '_id' ? 'id' : key] = convert(v);
  }
  return out;
}

/**
 * Full document from the database in API shape. Fields that older documents
 * are missing get their default (or null), so the API always returns every
 * field. Use toPlain instead for results read with a projection.
 */
export function fromDb<M extends ModelName>(model: M, doc: DocTypes[M]): Plain<DocTypes[M]> {
  const filled: Record<string, unknown> = { ...doc };
  for (const [field, rule] of Object.entries(MODELS[model].fields)) {
    if (filled[field] !== undefined) continue;
    if (rule === 'opt') filled[field] = null;
    else if (typeof rule === 'object') filled[field] = rule.d;
  }
  return toPlain(filled) as Plain<DocTypes[M]>;
}

/** Input for newDoc: ObjectId references may be given as strings. */
export type NewDocInput<T> = {
  [K in Exclude<keyof T, '_id'>]?: T[K] extends ObjectId
    ? ObjectId | string
    : T[K] extends ObjectId | null
      ? ObjectId | string | null
      : T[K];
};

/**
 * Build a complete document for insertOne/insertMany: assigns `_id`, fills
 * defaults, stores missing optional fields as null, sets timestamps and
 * converts string references to ObjectIds.
 */
export function newDoc<M extends ModelName>(model: M, data: NewDocInput<DocTypes[M]>): DocTypes[M] {
  const meta = MODELS[model];
  const now = new Date();
  const doc: Record<string, unknown> = { _id: new ObjectId() };
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) doc[key] = value;
  }
  for (const [field, rule] of Object.entries(meta.fields)) {
    if (rule === 'now' || rule === 'touch') {
      if (doc[field] === undefined) doc[field] = now;
    } else if (doc[field] === undefined) {
      doc[field] = rule === 'opt' ? null : rule.d;
    }
  }
  for (const field of meta.objectIds) {
    const value = doc[field];
    if (typeof value === 'string') {
      const id = toObjectId(value);
      if (!id) throw new InvalidIdError(field);
      doc[field] = id;
    } else if (value === '') {
      doc[field] = null;
    }
  }
  return doc as unknown as DocTypes[M];
}

/** `$set` fields that mark a document as updated now (updatedAt / lastUpdated). */
export function touched(model: ModelName): Record<string, Date> {
  const now = new Date();
  const out: Record<string, Date> = {};
  for (const [field, rule] of Object.entries(MODELS[model].fields)) {
    if (rule === 'touch') out[field] = now;
  }
  return out;
}

/** Thrown by newDoc when a reference is not a valid id. */
export class InvalidIdError extends Error {
  constructor(public field: string) {
    super(`Invalid id for ${field}`);
    this.name = 'InvalidIdError';
  }
}

/** True for a unique-index violation (MongoDB error 11000). */
export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000
  );
}

/** Group documents by a key, e.g. order items by orderId. */
export function groupBy<T extends Document>(docs: T[], key: (doc: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const doc of docs) {
    const k = key(doc);
    const list = map.get(k);
    if (list) list.push(doc);
    else map.set(k, [doc]);
  }
  return map;
}

/** Index documents by `_id` hex string for joining. */
export function byId<T extends { _id: ObjectId }>(docs: T[]): Map<string, T> {
  return new Map(docs.map((doc) => [doc._id.toHexString(), doc]));
}

/** Case-insensitive "contains" filter. */
export function containsInsensitive(text: string): { $regex: string; $options: 'i' } {
  return { $regex: text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
}
