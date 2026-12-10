import mongoose from "mongoose";

/**
 * Run `fn(session)` inside a MongoDB transaction.
 *
 * Transactions require a replica set — production (Atlas) always is one, but a
 * local standalone mongod is not. On standalone, we detect the driver's
 * "transactions not supported" error and transparently retry without a session
 * (fn receives session=null), so dev keeps working while prod gets atomicity.
 */
export async function withTxn(fn) {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (e) {
    try {
      await session.abortTransaction();
    } catch {
      // ignore abort errors
    }

    const standaloneUnsupported =
      e?.code === 20 || // IllegalOperation
      e?.codeName === "IllegalOperation" ||
      /replica set|transaction numbers|sessions are not supported/i.test(String(e?.message || ""));

    if (!standaloneUnsupported) throw e;

    return fn(null);
  } finally {
    await session.endSession();
  }
}

/** Attach `session` to a Mongoose query when present (no-op for standalone). */
export function txnQuery(query, session) {
  return session ? query.session(session) : query;
}
