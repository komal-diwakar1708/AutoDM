# Instagram Auto-Reply Bot

Automatically replies to **new comments on your Instagram reels/posts** with a
per-reel custom message. For each new comment it can:

- post a **public reply** under the comment, and
- send a **private DM** to the commenter (one per comment, within 7 days).

It uses Meta's **official Instagram Platform API** (Graph API). This is the
only ToS-compliant way to do this. Unofficial scraping/automation bots violate
Instagram's terms and get accounts banned.

---

## Two ways to find new comments

| | `MODE=poll` (default) | `MODE=webhook` |
|---|---|---|
| How | Checks your most recent posts every `POLL_INTERVAL_SECONDS` | Meta pushes each comment to `/webhook` |
| Reply speed | Within about a minute | Instant |
| Meta approval | **None** for your own account (Standard Access) | App must be **Live** with **Advanced Access** for `comments` (App Review + Business Verification) |
| Public URL / ngrok | Not needed | Required (HTTPS) |

Start with **poll mode** to test on your real account. Switch to webhook mode
once your app has been approved.

```
poll:    bot ──GET /{ig-user-id}/media, /{media-id}/comments──► Instagram
webhook: Instagram ──POST /webhook (comments)──► bot

then:    bot ──POST /{comment-id}/replies   (public reply)──► Instagram
         bot ──POST /me/messages (your Page) (DM)          ──► Instagram
```

For each new **top-level** comment the bot skips your own comments and
duplicates, looks up the message for that post in `reels.json`, and sends the
public reply and/or DM. Replies inside a thread are ignored, so the bot never
answers people replying to it.

---

## Prerequisites

- **Node.js 18+**
- An Instagram **Business or Creator** account that is **public**
- A **Facebook Page** linked to that Instagram account
- A **Meta Developer App** (https://developers.facebook.com/apps) where you are an admin

---

## Test on your own account (poll mode)

### 1. Install

```bash
cd AutomateInsta
npm install
cp .env.example .env
```

### 2. Create the Meta app

1. Create an app at https://developers.facebook.com/apps (type: **Business**).
2. Add the **Instagram** product and choose the API setup with **Facebook Login**.
3. Make sure you're an admin of the app and of the Facebook Page linked to your
   Instagram account.

### 3. Get a Page access token and your IG user ID

1. Open the [Graph API Explorer](https://developers.facebook.com/tools/explorer/),
   pick your app, and add these permissions: `instagram_basic`,
   `instagram_manage_comments`, `pages_read_engagement`, `pages_show_list`
   (plus `pages_messaging` and `instagram_manage_messages` if you want DMs).
2. Click **Generate Access Token** and approve your Page and Instagram account.
3. Make the token long-lived: paste it into the
   [Access Token Debugger](https://developers.facebook.com/tools/debug/accesstoken/)
   and click **Extend Access Token**. Then, back in the Explorer with the
   extended user token, run:

   ```
   GET /me/accounts?fields=name,access_token,instagram_business_account
   ```

   The `access_token` for your Page is your `PAGE_ACCESS_TOKEN`, and
   `instagram_business_account.id` is your `IG_USER_ID`.

### 4. Fill in `.env`

| Variable | Value |
|----------|-------|
| `MODE` | `poll` |
| `PAGE_ACCESS_TOKEN` | Page token from step 3 |
| `IG_USER_ID` | `instagram_business_account.id` from step 3 |
| `DRY_RUN` | `true` for a first run that only logs what it would reply |

`SEND_PUBLIC_REPLY` / `SEND_PRIVATE_REPLY` switch each channel on or off.
`POLL_INTERVAL_SECONDS` (default 60) and `POLL_MEDIA_LIMIT` (default 5) control
how often and how many recent posts are checked.

### 5. Map posts to messages

List your recent posts and their media IDs (this also confirms the token works):

```bash
npm run media
```

Then edit [`reels.json`](reels.json). Each reel gets its own public `reply`
and its own private `dm`:

```json
{
  "default": { "reply": "Thanks for commenting!" },
  "<MEDIA_ID>": {
    "reply": "Thanks! Check your DMs for the link.",
    "dm": "Hi! Here's the link you asked about: https://example.com"
  },
  "<OTHER_MEDIA_ID>": "Same text for the reply and the DM"
}
```

- Leave out `reply` or `dm` to skip that one for the reel.
- A plain string is used for both the reply and the DM.
- `default` covers posts that aren't listed; remove it to stay silent on them.

The file is re-read on every check, so you can edit messages without
restarting.

### 6. Run and test

```bash
npm start
```

You should see `[poll] connected as @your_account`. Then, from a **different**
Instagram account, comment on one of your recent posts. Within a minute the
logs show the comment being handled and the reply appears on Instagram.

Only comments posted **after** the bot starts get a reply, so existing comments
are never answered by surprise.

**DMs need two extra things:**

- In the Instagram app on your account: **Settings → Messages and story
  replies → Message controls → Connected tools → Allow access to messages**.
  While it's off, every DM fails with error `200` / subcode `2534041`.
- While the app is unapproved (Standard Access), Meta only lets it reach people
  who have a role on the app. Add the commenting account as an **Instagram
  Tester** in the App Dashboard (App roles). DMs to everyone else need App
  Review. Public replies don't have this restriction.

---

## Webhook mode (after approval)

1. Get **Business Verification** and **App Review** for
   `instagram_manage_comments` (and `pages_messaging` for DMs), and
   set the app to **Live**.
2. Add `pages_manage_metadata` to the token's permissions.
3. In `.env` set `MODE=webhook`, `VERIFY_TOKEN` (any random string) and
   `APP_SECRET` (App Dashboard → Settings → Basic).
4. Run `npm start` and expose it over HTTPS, e.g. `ngrok http 3000`, or deploy
   to Render, Railway, Fly.io or a VPS.
5. App Dashboard → **Instagram** → **Webhooks**: callback URL
   `https://<your-host>/webhook`, the same verify token, then **Verify and
   Save**. You should see `[webhook] verification succeeded` in the logs.
6. Subscribe to the **`comments`** field, and enable it for your Page:

   ```
   POST /{page-id}/subscribed_apps?subscribed_fields=comments
   ```

---

## Limitations

- Private replies (DMs): **only one per comment**, and only **within 7 days**.
  DM failures are logged and don't block the public reply.
- Graph API **rate limits** apply. Each poll costs `1 + POLL_MEDIA_LIMIT` calls,
  so keep the interval and post count modest.
- Poll mode reads up to the 50 newest comments per post per check.
- Handled comment IDs are kept in memory. For multiple instances, back
  `src/dedupe.js` with Redis or a database.
- Rotate the Page token before it expires.

---

## Project structure

```
AutomateInsta/
├── package.json
├── .env.example          # copy to .env and fill in
├── reels.json            # media ID -> custom message
├── README.md
└── src/
    ├── server.js         # Express app; starts poll or webhook mode
    ├── poller.js         # poll mode: checks recent posts for new comments
    ├── handler.js        # shared comment handling (filters, lookup, replies)
    ├── listMedia.js      # `npm run media`: list recent posts and their IDs
    ├── config.js         # env loading/validation
    ├── verifyWebhook.js  # GET /webhook subscription verification
    ├── signature.js      # X-Hub-Signature-256 validation
    ├── instagram.js      # Graph API calls
    ├── messages.js       # reels.json lookup
    └── dedupe.js         # skip already-handled comment IDs
```

## Endpoints

- `GET /health` — health check (both modes)
- `GET /webhook` — Meta subscription verification (webhook mode)
- `POST /webhook` — comment notifications, signature-verified (webhook mode)
