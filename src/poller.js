import { config } from "./config.js";
import { describeError, getAccount, listComments, listRecentMedia } from "./instagram.js";
import { handleComment } from "./handler.js";
import { messageForMedia } from "./messages.js";

// Must stay well below the dedupe TTL in dedupe.js (24h); otherwise a comment
// could expire from the dedupe store while still eligible and get a second reply.
const MAX_COMMENT_AGE_MS = 6 * 60 * 60 * 1000;

/**
 * Polling mode: every POLL_INTERVAL_SECONDS, read the newest comments on your
 * most recent POLL_MEDIA_LIMIT posts/reels and reply to new ones.
 *
 * Only comments created after the bot started are answered, so old comments
 * never get a surprise reply and restarts don't cause duplicates.
 */
export async function startPolling() {
  const startedAt = Date.now();

  const account = await getAccount();
  console.log(
    `[poll] connected as @${account.username} (${account.media_count} posts); checking ${config.pollMediaLimit} most recent every ${config.pollIntervalSeconds}s`
  );
  console.log("[poll] only comments posted from now on will get a reply");

  const tick = async () => {
    try {
      await pollOnce(startedAt, account.username);
    } catch (err) {
      console.error(`[poll] check failed: ${describeError(err)}`);
    } finally {
      setTimeout(tick, config.pollIntervalSeconds * 1000);
    }
  };
  await tick();
}

async function pollOnce(startedAt, ownUsername) {
  const cutoff = Math.max(startedAt, Date.now() - MAX_COMMENT_AGE_MS);
  const media = await listRecentMedia(config.pollMediaLimit);

  for (const item of media) {
    if (!messageForMedia(item.id)) continue;

    let comments;
    try {
      comments = await listComments(item.id);
    } catch (err) {
      console.error(`[poll] could not read comments on ${item.id}: ${describeError(err)}`);
      continue;
    }

    const fresh = comments
      .filter((c) => Date.parse(c.timestamp) >= cutoff)
      .filter((c) => c.username !== ownUsername)
      .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

    for (const c of fresh) {
      await handleComment({
        commentId: c.id,
        text: c.text,
        fromId: c.from?.id,
        fromUsername: c.username ?? c.from?.username,
        mediaId: item.id,
      });
    }
  }
}
