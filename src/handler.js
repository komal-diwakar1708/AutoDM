import { config } from "./config.js";
import { replyToComment, sendPrivateReply } from "./instagram.js";
import { markHandled } from "./dedupe.js";
import { messageForMedia } from "./messages.js";

/**
 * Replies to a single comment. Used by both webhook and polling modes.
 * Expects a normalized comment: { commentId, parentId, text, fromId, fromUsername, mediaId }.
 */
export async function handleComment(comment) {
  const { commentId, parentId, text = "", fromId, fromUsername, mediaId } = comment;

  if (!commentId) {
    console.warn("[comment] payload missing comment id; skipping");
    return;
  }

  // Only answer top-level comments. Without this the bot would also answer
  // people replying in a thread, including replies to the bot itself.
  if (parentId) {
    console.log(`[comment] ${commentId} is a reply in a thread; skipping`);
    return;
  }

  // Skip comments authored by our own account to avoid reply loops.
  if (fromId && fromId === config.igUserId) {
    console.log(`[comment] ${commentId} is from self; skipping`);
    return;
  }

  // Guard against duplicate deliveries / webhook retries / repeated polls.
  if (!markHandled(commentId)) return;

  const message = messageForMedia(mediaId);
  if (!message) {
    console.log(
      `[comment] no message mapped for media ${mediaId} and no default; skipping`
    );
    return;
  }

  console.log(
    `[comment] handling ${commentId} on media ${mediaId} from @${
      fromUsername ?? fromId ?? "unknown"
    }: "${text}"`
  );

  const reply = config.sendPublicReply ? message.reply : null;
  const dm = config.sendPrivateReply ? message.dm : null;

  if (config.dryRun) {
    if (reply) console.log(`[dry-run] would reply publicly to ${commentId}: "${reply}"`);
    if (dm) console.log(`[dry-run] would DM the commenter of ${commentId}: "${dm}"`);
    return;
  }

  if (reply) {
    await replyToComment(commentId, reply);
  }

  if (dm) {
    await sendPrivateReply(commentId, dm);
  }
}

/** Normalizes a `comments` webhook `value`. Facebook Login payloads use `comment_id`; Instagram Login uses `id`. */
export function commentFromWebhook(value = {}) {
  return {
    commentId: value.id ?? value.comment_id,
    parentId: value.parent_id,
    text: value.text,
    fromId: value.from?.id,
    fromUsername: value.from?.username,
    mediaId: value.media?.id,
  };
}
