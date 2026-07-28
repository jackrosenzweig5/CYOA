# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # local dev server (Next.js)
npm run build    # production build
npm start        # run production build
```

No test runner or linter is configured.

**Local dev requires real env vars** — copy `.env.example` to `.env.local` and fill in all three values. There is no mock/offline mode.

Required env vars:
- `ANTHROPIC_API_KEY` — Anthropic API key; used server-side only, never sent to the browser
- `KV_REST_API_URL` / `KV_REST_API_TOKEN` — Vercel KV (Upstash Redis); auto-injected when you connect a KV store via the Vercel dashboard

## Architecture

A Beach Resort is a turn-based multiplayer story game. An AI Narrator (Claude Sonnet, called directly via raw `fetch`) runs the fiction; shared game state lives in Vercel KV.

### File map

| Path | Role |
|---|---|
| `app/page.js` | Entire client UI — one `"use client"` React component, three views (`landing` / `char` / `game`) controlled by `view` state, inline CSS, 3-second polling loop |
| `lib/game.js` | All server-side logic: KV helpers, Narrator prompt builder, `tryResolveTurn`, `toClientView` |
| `app/api/*/route.js` | Next.js Route Handlers: `create`, `join`, `start`, `action`, `vote`, `abandon`, `state` |

### State shape (stored in KV as `br:{CODE}:state`)

```js
{
  code, hostId, phase,   // "lobby" | "playing"
  turn,                  // current turn number
  players,               // { [playerId]: { id, name, role, pronouns, desc } }
  secret,                // { playerId, tie } — never sent to browser; null if no secret this game
  beats,                 // array of resolved turns: { turn, scene, private, actions }
  facts,                 // rolling ledger of canon facts (max 40), used in Narrator prompt
  pending,               // { [turn]: { actions: { [playerId]: text }, votes: { [playerId]: true } } }
}
```

### Turn resolution (`tryResolveTurn`)

Called from both `/api/action` and `/api/vote` after each submission. Fires the Narrator when **all players have submitted actions** OR **a majority have voted to advance**. A 30-second Redis lock (`br:{CODE}:lock:{turn}`) prevents double-firing. The lock is set with `nx: true` so only one concurrent caller wins.

### Privacy model (`toClientView`)

Before sending state to the browser, `toClientView` strips:
- `secret` entirely (the identity of the secretly-entangled player is never exposed)
- All private notes except the requesting player's own note from each beat

The `pendingActionIds` / `pendingVoteCount` / `myActionSubmitted` / `myVoteSubmitted` fields are computed here and replace raw `pending` data.

### Narrator prompt

Built by `buildPrompt` in `lib/game.js`. Key elements:
- `beatGuidance(turn)` injects story-arc instructions based on turn number (establish → inciting incident → escalation → confrontation)
- Only the last 5 beats of history are included to stay within token budget
- Private notes from past beats are included in history (they are canon even though only one player saw them)
- The model is `claude-sonnet-5`; response is expected as a raw JSON object with `{ scene, private, newFacts }`

### Session persistence

Player identity (`{ id, name, role, ... }`) is stored in `localStorage` under `br_sessions` — a `{ [code]: player }` map. This allows resuming a game after closing the tab without re-joining.

### Invite / deep-link flow

`?join=CODE` in the URL is parsed on mount and pre-fills the join flow. The "Invite friends" button uses `navigator.share` (mobile) or `navigator.clipboard` (desktop) to share the link.

### `ROLES` duplication

The `ROLES` array is defined in both `lib/game.js` (server, used in prompt building) and `app/page.js` (client, used for display labels). Keep them in sync when adding or renaming roles.
