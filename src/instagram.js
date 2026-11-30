import axios from "axios";
import { config } from "./config.js";

const baseUrl = `https://graph.facebook.com/${config.graphApiVersion}`;

export function describeError(error) {
  if (error.response?.data?.error) {
    const e = error.response.data.error;
    return `${e.type || "APIError"} (code ${e.code}${
      e.error_subcode ? `/${e.error_subcode}` : ""
    }): ${e.message}`;
  }
  return error.message;
}

async function get(path, params = {}) {
  const { data } = await axios.get(`${baseUrl}/${path}`, {
    params: { ...params, access_token: config.pageAccessToken },
  });
  return data;
}

/** GET /{ig-user-id}?fields=... — confirms the token can see the account. */
export function getAccount() {
  return get(config.igUserId, { fields: "id,username,media_count" });
}

/** GET /{ig-user-id}/media — newest posts/reels first. */
export async function listRecentMedia(limit) {
  const data = await get(`${config.igUserId}/media`, {
    fields: "id,caption,media_product_type,timestamp,permalink,comments_count",
    limit,
  });
  return data.data ?? [];
}

/** GET /{ig-media-id}/comments — top-level comments only (replies live under /replies). */
export async function listComments(mediaId, limit = 50) {
  const data = await get(`${mediaId}/comments`, {
    fields: "id,text,timestamp,username,from",
    limit,
  });
  return data.data ?? [];
}

/**
 * Posts a public reply under a top-level comment.
 * POST /{ig-comment-id}/replies?message=...
 *
 * Note: Instagram only allows replying to top-level comments; a reply to a
 * reply is automatically appended to the parent thread.
 */
export async function replyToComment(commentId, message) {
  try {
    const { data } = await axios.post(
      `${baseUrl}/${commentId}/replies`,
      null,
      {
        params: {
          message,
          access_token: config.pageAccessToken,
        },
      }
    );
    console.log(`[public] replied to comment ${commentId} -> id ${data.id}`);
    return { ok: true, id: data.id };
  } catch (error) {
    console.error(
      `[public] failed to reply to comment ${commentId}: ${describeError(error)}`
    );
    return { ok: false, error: describeError(error) };
  }
}

/**
 * Sends a private DM to the person who left a comment.
 * POST /me/messages with recipient.comment_id — with a Page token, /me is the
 * Page linked to the Instagram account, which is what this endpoint requires.
 *
 * Limitations (per Meta docs): only one private reply per comment, must be
 * sent within 7 days of the comment. Failures here are non-fatal.
 */
export async function sendPrivateReply(commentId, message) {
  try {
    const { data } = await axios.post(
      `${baseUrl}/me/messages`,
      {
        recipient: { comment_id: commentId },
        message: { text: message },
      },
      {
        params: { access_token: config.pageAccessToken },
        headers: { "Content-Type": "application/json" },
      }
    );
    console.log(
      `[private] DM sent for comment ${commentId} -> message id ${data.message_id}`
    );
    return { ok: true, id: data.message_id };
  } catch (error) {
    console.error(
      `[private] failed to DM commenter for ${commentId}: ${describeError(error)}`
    );
    return { ok: false, error: describeError(error) };
  }
}
