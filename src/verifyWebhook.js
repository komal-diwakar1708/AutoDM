import { config } from "./config.js";

/**
 * Express GET handler for Meta's webhook subscription verification.
 *
 * When you register/verify the callback URL in the Meta App Dashboard, Meta
 * sends a GET request with hub.mode=subscribe, hub.verify_token, and
 * hub.challenge. We echo back hub.challenge only if the token matches ours.
 * See: https://developers.facebook.com/docs/graph-api/webhooks/getting-started
 */
export function verifyWebhook(req, res) {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === config.verifyToken) {
    console.log("[webhook] verification succeeded");
    return res.status(200).send(challenge);
  }

  console.warn("[webhook] verification failed (mode/token mismatch)");
  return res.sendStatus(403);
}
