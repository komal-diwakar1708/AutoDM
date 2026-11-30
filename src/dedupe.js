/**
 * Tracks comment IDs we've already handled so webhook retries (Meta re-sends
 * on non-200 or timeout) don't produce duplicate replies.
 *
 * This is an in-memory store, so handled IDs are lost on restart. For a
 * production deployment across multiple instances/restarts, back this with
 * Redis or a database. Entries auto-expire so the set doesn't grow unbounded.
 */
const TTL_MS = 24 * 60 * 60 * 1000; // 24h
const seen = new Map();

function sweep() {
  const now = Date.now();
  for (const [id, expiresAt] of seen) {
    if (expiresAt <= now) seen.delete(id);
  }
}

/**
 * Returns true the first time an ID is seen, false on subsequent calls
 * (i.e. false means "already handled, skip it").
 */
export function markHandled(commentId) {
  sweep();
  if (seen.has(commentId)) return false;
  seen.set(commentId, Date.now() + TTL_MS);
  return true;
}

export function handledCount() {
  return seen.size;
}
