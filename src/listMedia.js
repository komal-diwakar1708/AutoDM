import { describeError, getAccount, listRecentMedia } from "./instagram.js";

// Usage: npm run media [-- <count>]
// Prints your recent posts/reels with their media IDs for reels.json.
const count = Number(process.argv[2]) || 10;

try {
  const account = await getAccount();
  console.log(`Connected as @${account.username} (${account.media_count} posts)\n`);

  for (const m of await listRecentMedia(count)) {
    const caption = (m.caption ?? "").replace(/\s+/g, " ").slice(0, 60);
    console.log(`${m.id}  ${m.media_product_type ?? ""}  ${m.comments_count ?? 0} comments  ${m.timestamp}`);
    console.log(`    ${caption || "(no caption)"}`);
    console.log(`    ${m.permalink}\n`);
  }
} catch (err) {
  console.error(`Could not list media: ${describeError(err)}`);
  process.exit(1);
}
