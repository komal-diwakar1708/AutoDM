import express from "express";
import { config } from "./config.js";
import { verifyWebhook } from "./verifyWebhook.js";
import { captureRawBody, verifySignature } from "./signature.js";
import { handledCount } from "./dedupe.js";
import { commentFromWebhook, handleComment } from "./handler.js";
import { startPolling } from "./poller.js";
import { describeError } from "./instagram.js";

const app = express();

app.use(express.json({ verify: captureRawBody }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", mode: config.mode, handledComments: handledCount() });
});

if (config.mode === "webhook") {
  // Webhook subscription verification (Meta calls this once during setup).
  app.get("/webhook", verifyWebhook);

  // Incoming comment notifications. Signature is verified before processing.
  app.post("/webhook", verifySignature, async (req, res) => {
    // Acknowledge immediately so Meta doesn't retry; process asynchronously.
    res.sendStatus(200);

    try {
      await handleWebhook(req.body);
    } catch (err) {
      console.error(`[webhook] unhandled error: ${err.stack || err.message}`);
    }
  });
}

async function handleWebhook(body) {
  if (body.object !== "instagram") {
    console.log(`[webhook] ignoring object type "${body.object}"`);
    return;
  }

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "comments") continue;
      await handleComment(commentFromWebhook(change.value));
    }
  }
}

app.listen(config.port, () => {
  console.log(
    `[server] Instagram auto-reply bot listening on port ${config.port} (mode: ${config.mode})`
  );
  console.log(
    `[server] public reply: ${config.sendPublicReply ? "on" : "off"} | private DM: ${
      config.sendPrivateReply ? "on" : "off"
    }${config.dryRun ? " | DRY RUN (nothing is posted)" : ""}`
  );
});

if (config.mode === "poll") {
  startPolling().catch((err) => {
    console.error(`[poll] could not start: ${describeError(err)}`);
    process.exit(1);
  });
}

export { app, handleWebhook };
