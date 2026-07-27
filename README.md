# A Beach Resort — standalone deploy

This is the same game, ported off Claude artifacts onto a real (tiny) web app.
No Claude account needed for players — just a link. You pay for the AI calls
via your own Anthropic API key, billed to you.

## What changed vs. the artifact version
- Your Anthropic API key lives only on the server (`ANTHROPIC_API_KEY` env var) —
  never sent to the browser.
- Shared game state lives in Vercel KV (free tier) instead of artifact storage.
- **Private notes are now actually private** — the server only ever sends a
  player their own note, never everyone else's. (The artifact version couldn't
  do this; this version can, since it's a real backend.)
- Turn resolution happens the moment the last action/vote comes in, on
  whichever device sent it — there's no single "host device" that has to stay
  online for the game to progress.

## Deploy steps (10-ish minutes, free tier)

1. **Get an Anthropic API key**
   Go to https://console.anthropic.com/settings/keys → Create Key. Copy it.

2. **Install the Vercel CLI** (if you don't have it)
   ```
   npm install -g vercel
   ```

3. **From this project folder, deploy:**
   ```
   vercel
   ```
   Follow the prompts (log in / sign up if asked — free). When it asks
   "link to existing project?" say no, accept the defaults.

4. **Add a KV store** (this gives you `KV_REST_API_URL` / `KV_REST_API_TOKEN`
   automatically — no manual copying):
   - Go to your new project on https://vercel.com/dashboard
   - Storage tab → Create Database → KV (Upstash) → Connect to your project
   - Vercel injects the env vars for you automatically.

5. **Add your Anthropic key as a secret:**
   - Project → Settings → Environment Variables
   - Add `ANTHROPIC_API_KEY` = (the key from step 1)
   - Redeploy (Project → Deployments → ⋯ on the latest → Redeploy) so the new
     env var takes effect.

6. **Open the URL Vercel gives you** (something like
   `https://beach-resort-game.vercel.app`) — that's the link to send friends.
   No login required on their end.

## Local testing before you deploy (optional)
```
npm install
cp .env.example .env.local   # fill in your real ANTHROPIC_API_KEY
npm run dev
```
Note: local dev needs a real KV store too (steps above), or you can point
`KV_REST_API_URL`/`KV_REST_API_TOKEN` at the same Vercel KV instance for
local testing.

## Known limitations (prototype-grade)
- Turn resolution uses a simple lock to avoid double-firing the Narrator on
  simultaneous submissions — fine for a handful of friends, not built for
  scale.
- No auth: anyone with a room code can join while it's in the lobby. Fine for
  friends, not for a public game night.
- Cost: every turn is one Claude Sonnet 5 API call. Keep an eye on usage in
  the Anthropic console while testing; you can swap the model string in
  `lib/game.js` (`callNarrator`) to a cheaper one later if needed.
