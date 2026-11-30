import dotenv from "dotenv";

dotenv.config();

function required(name) {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(
      `Missing required environment variable "${name}". Copy .env.example to .env and fill it in.`
    );
  }
  return value.trim();
}

function optional(name, fallback) {
  const value = process.env[name];
  return value && value.trim() !== "" ? value.trim() : fallback;
}

function bool(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") return fallback;
  return value.trim().toLowerCase() === "true";
}

const mode = optional("MODE", "poll").toLowerCase();
if (mode !== "poll" && mode !== "webhook") {
  throw new Error(`MODE must be "poll" or "webhook" (got "${mode}").`);
}

const webhookOnly = (name) => (mode === "webhook" ? required(name) : optional(name, ""));

export const config = {
  mode,
  port: Number(optional("PORT", "3000")),
  verifyToken: webhookOnly("VERIFY_TOKEN"),
  appSecret: webhookOnly("APP_SECRET"),
  pageAccessToken: required("PAGE_ACCESS_TOKEN"),
  igUserId: required("IG_USER_ID"),
  graphApiVersion: optional("GRAPH_API_VERSION", "v25.0"),
  sendPublicReply: bool("SEND_PUBLIC_REPLY", true),
  sendPrivateReply: bool("SEND_PRIVATE_REPLY", true),
  dryRun: bool("DRY_RUN", false),
  pollIntervalSeconds: Math.max(15, Number(optional("POLL_INTERVAL_SECONDS", "60"))),
  pollMediaLimit: Math.max(1, Number(optional("POLL_MEDIA_LIMIT", "5"))),
};
