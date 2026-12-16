/**
 * Just enough of a MongoDB collection for the counter and rate-limit tests:
 * documents keyed by _id, `$inc` / `$setOnInsert` updates, upserts and a
 * duplicate-key error (code 11000) on insert.
 */
export class FakeCollection<T extends { _id: string }> {
  docs = new Map<string, T>();

  async findOneAndUpdate(
    filter: { _id: string },
    update: { $inc?: Record<string, number>; $setOnInsert?: Record<string, unknown> },
    options: { upsert?: boolean } = {},
  ): Promise<T | null> {
    let doc = this.docs.get(filter._id);
    if (!doc) {
      if (!options.upsert) return null;
      doc = { _id: filter._id, ...(update.$setOnInsert ?? {}) } as unknown as T;
    }
    const next: Record<string, unknown> = { ...doc };
    for (const [key, by] of Object.entries(update.$inc ?? {}))
      next[key] = Number(next[key] ?? 0) + by;
    this.docs.set(filter._id, next as T);
    return next as T;
  }

  async insertOne(doc: T) {
    if (this.docs.has(doc._id)) throw Object.assign(new Error('duplicate key'), { code: 11000 });
    this.docs.set(doc._id, doc);
  }

  async createIndex() {
    return 'ok';
  }
}
