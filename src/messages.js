import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const reelsPath = join(__dirname, "..", "reels.json");

/**
 * Resolves what to send for a given reel/media ID from reels.json.
 *
 * Each entry is either an object { "reply": "...", "dm": "..." } (either key
 * optional; a missing key means don't send that one) or a plain string, which
 * is used for both the public reply and the DM.
 *
 * The file is read on every lookup so you can edit messages without
 * restarting the server. Falls back to the "default" entry when the reel
 * isn't explicitly mapped; returns null if there's nothing to send.
 */
export function messageForMedia(mediaId) {
  let reels;
  try {
    reels = JSON.parse(readFileSync(reelsPath, "utf8"));
  } catch (err) {
    console.error(`[messages] could not read reels.json: ${err.message}`);
    return null;
  }

  const entry =
    mediaId && Object.prototype.hasOwnProperty.call(reels, mediaId)
      ? reels[mediaId]
      : reels.default;

  if (typeof entry === "string") return { reply: entry, dm: entry };
  if (!entry || typeof entry !== "object") return null;

  const reply = typeof entry.reply === "string" && entry.reply.trim() ? entry.reply : null;
  const dm = typeof entry.dm === "string" && entry.dm.trim() ? entry.dm : null;
  return reply || dm ? { reply, dm } : null;
}
