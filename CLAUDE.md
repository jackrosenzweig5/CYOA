# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # local dev server (Next.js)
npm run build    # production build
npm start        # run production build
```

No test runner or linter is configured.

**Deploy workflow:** `main` is connected to Vercel via its GitHub integration — pushing to `origin/main` auto-deploys to production, no `vercel` CLI step needed. Before pushing, run `npm run build` locally to catch breakage before it hits the live site. Once asked to ship a change, commit and push to `origin/main` directly without asking for confirmation each time.

**Local dev requires real env vars** — copy `.env.example` to `.env.local` and fill in all three values. There is no mock/offline mode.

Required env vars:
- `ANTHROPIC_API_KEY` — Anthropic API key; used server-side only, never sent to the browser
- `KV_REST_API_URL` / `KV_REST_API_TOKEN` — Vercel KV (Upstash Redis); auto-injected when you connect a KV store via the Vercel dashboard, or point at the same instance for local testing

## Architecture

A Beach Resort is a turn-based multiplayer murder-mystery story game. An AI Narrator (Claude Sonnet, called directly via raw `fetch`, never an SDK) plays every NPC and narrates each turn; shared game state lives in Vercel KV. There's no host device that must stay online — turn resolution is server-authoritative and fires from whichever request happens to satisfy it.

### File map

| Path | Role |
|---|---|
| `app/page.js` | Entire client UI — one `"use client"` React component, three views (`landing` / `char` / `game`) controlled by `view` state, inline CSS, 3-second polling loop |
| `lib/game.js` | All server-side logic: KV helpers, the fixed story content (cast, mystery, `INITIAL_FACTS`), Narrator prompt builder, `tryResolveTurn`, `toClientView` |
| `app/api/*/route.js` | Next.js Route Handlers: `create`, `join`, `start`, `action`, `vote`, `retry`, `kick`, `abandon`, `state` |

### State shape (stored in KV as `br:{CODE}:state`)

```js
{
  code, hostId, phase,   // "lobby" | "playing"
  turn,                  // current turn number
  players,               // { [playerId]: { id, name, role: "guest", pronouns, desc } }
  beats,                 // array of resolved turns: { turn, scene, private, actions }
  facts,                 // rolling ledger of canon facts (max 50), used in Narrator prompt
  pending,               // { [turn]: { actions: { [playerId]: text }, votes: { [playerId]: true } } }
}
```

There is no per-player secret role or hidden identity — every player is simply a "new arriving guest." The mystery lives entirely in the fixed NPC cast (see below), not in any player's own character.

### Turn resolution (`tryResolveTurn`)

Fires the Narrator when **all players have submitted actions** OR **a majority have voted to advance** (a straggler acts "passively" that turn). A 30-second Redis lock (`br:{CODE}:lock:{turn}`, `nx: true`) prevents double-firing when multiple requests race.

`tryResolveTurn` is called from three places, not just action/vote submission:
- `/api/action` and `/api/vote`, after recording the submission
- `/api/state` (GET), opportunistically, on every poll — this is what makes the game **self-healing**: if a prior Narrator call failed (bad key, transient error) after everyone had already submitted, nothing would otherwise retrigger resolution. `/api/state` swallows the error so a single flaky poll doesn't surface to every viewer.
- `/api/retry`, which does *not* swallow the error — it's wired to the "Taking a while? Retry the Narrator" button so a stuck player can force an attempt and see the failure directly.

### Privacy model (`toClientView`)

Before sending state to the browser, `toClientView` strips all private notes except the requesting player's own note from each beat, and replaces raw `pending` data with `pendingActionIds` / `pendingVoteCount` / `myActionSubmitted` / `myVoteSubmitted`.

### Story content is fixed, not procedurally generated

Unlike a generic "any premise" story engine, the entire mystery — setting, full named NPC cast, the smuggling pipeline, and the murder — is hardcoded into `lib/game.js` as canon the Narrator must never contradict. Three parts must be kept consistent with each other when editing the story:
- The cast/setting/pipeline description embedded directly in `buildPrompt`'s returned string
- `INITIAL_FACTS`, which pre-seeds the facts ledger with each character's starting knowledge/suspicion state
- `beatGuidance(turn)`, which scripts turns 1–4 beat-by-beat (Welcome Dinner → dinner tables → after-dinner mingling → the forced discovery of Samira's body), then falls back to emergent "investigation" (turns 5–7) and "confrontation" (turn 8+) guidance

There's no defined story-end condition — turn 8+ is open-ended.

### Narrator prompt

Built by `buildPrompt` in `lib/game.js`. Beyond the story content above:
- Only the last 5 beats of history are included to stay within token budget
- Private notes from past beats are included in the history sent back to the Narrator (they are canon even though only one player saw them) — clue/object details mentioned only in a private note must stay consistent later
- The prompt requires the shared scene to recap each player's visible action before narrating consequences, since each player only ever sees their own submitted action, not the others'
- Players are treated as a single traveling group by default; splitting up is meant to be a deliberate story event, not incidental drift
- The model is `claude-sonnet-5`; response is expected as a raw JSON object with `{ scene, private, newFacts }`

### Session persistence

Player identity (`{ id, name, role, ... }`) is stored in `localStorage` under `br_sessions` — a `{ [code]: player }` map. This allows resuming a game after closing the tab without re-joining. If the host ends the island (see below), a player's next poll gets a 404, which clears their local session automatically and returns them to the landing view with an explanatory message.

### Invite / deep-link flow

`?join=CODE` in the URL is parsed on mount and pre-fills the join flow. The "Invite friends" button uses `navigator.share` (mobile) or `navigator.clipboard` (desktop) to share the link.

### Removing a player (`/api/kick`)

Host-only: deletes a player from `state.players` and clears any pending action/vote they had for the current turn, then attempts `tryResolveTurn` (removing a straggler can complete the "all players submitted" condition). The removed player's own next `/api/state` poll (or `/api/action`/`/api/vote` call) gets a 403 "You've been removed from this island," which the client treats like the abandon-404 case — session cleared, bounced to landing with an explanatory message. The host can't kick themself; they must use `/api/abandon` instead.

### Ending an island (`/api/abandon`)

Host-only: permanently `kv.del`s the state key. There's no soft-delete or confirmation server-side — the client (`app/page.js`) gates it behind a `window.confirm` since it can't be undone.
