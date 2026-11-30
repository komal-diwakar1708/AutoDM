import crypto from "crypto";
import { config } from "./config.js";

/**
 * Captures the raw request body so we can compute the HMAC signature.
 * Pass this as the `verify` option to express.json().
 */
export function captureRawBody(req, _res, buf) {
  req.rawBody = buf;
}

/**
 * Express middleware validating the X-Hub-Signature-256 header.
 *
 * Meta signs every webhook POST with an HMAC-SHA256 of the raw request body,
 * keyed by your App Secret. Rejecting requests that don't match ensures only
 * Meta (and no spoofed caller) can trigger auto-replies.
 * See: https://developers.facebook.com/docs/graph-api/webhooks/getting-started#validating-payloads
 */
export function verifySignature(req, res, next) {
  const header = req.get("x-hub-signature-256");
  if (!header || !header.startsWith("sha256=")) {
    console.warn("[signature] missing or malformed X-Hub-Signature-256 header");
    return res.sendStatus(401);
  }

  if (!req.rawBody) {
    console.warn("[signature] raw body unavailable; cannot verify signature");
    return res.sendStatus(400);
  }

  const expected = crypto
    .createHmac("sha256", config.appSecret)
    .update(req.rawBody)
    .digest("hex");

  const provided = header.slice("sha256=".length);

  const expectedBuf = Buffer.from(expected, "hex");
  const providedBuf = Buffer.from(provided, "hex");

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    console.warn("[signature] signature mismatch; rejecting request");
    return res.sendStatus(401);
  }

  return next();
}
