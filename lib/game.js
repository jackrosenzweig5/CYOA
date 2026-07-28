import { kv } from "@vercel/kv";

export const ROLES = [
  { id: "guest", label: "Resort Guest", blurb: "Here for the inaugural launch. Or so you say." },
  { id: "staff", label: "Resort Staff", blurb: "You see everything. Guests tip better when you pretend you don't." },
  { id: "proprietor", label: "The Proprietor", blurb: "Your name is on the deed and the debts." },
  { id: "archeologist", label: "Dig Team Member", blurb: "The site keeps losing artifacts. You keep losing sleep." },
];

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ";
export function roomCode() {
  return Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
}
export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export const stateKey = (code) => `br:${code}:state`;

export async function getState(code) {
  const raw = await kv.get(stateKey(code));
  if (!raw) return null;
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}
export async function setState(code, state) {
  await kv.set(stateKey(code), JSON.stringify(state));
}
export async function deleteState(code) {
  await kv.del(stateKey(code));
}

/* ---------- narrator prompt (ported from the artifact prototype) ---------- */
function beatGuidance(turn) {
  if (turn <= 2) return "ESTABLISH: settle players into the island and their roles. Plant one small oddity each turn (a mislabeled crate, a nervous accountant, a fisherman with new money). Do NOT reveal the smuggling ring yet.";
  if (turn <= 4) return "INCITING INCIDENT: by now something undeniable must happen — a theft discovered at the dig, a body of evidence, an overheard deal. If players are drifting (sunbathing, small talk), force the incident into their path directly.";
  if (turn <= 7) return "ESCALATION: the ring gets nervous and makes mistakes. Raise stakes each turn: threats, a break-in, the junior police officer covering something up. Entangle every player personally.";
  return "CONFRONTATION: drive toward a climax — an exposure, a chase, a standoff at the dig site or the heritage estate. Give players consequential choices. Begin resolving threads.";
}

function buildPrompt(game, actions, isOpening) {
  const roster = Object.values(game.players)
    .map((p) => `- id:"${p.id}" | ${p.name} (${p.pronouns || "they/them"}) | ${ROLES.find((r) => r.id === p.role)?.label || p.role} | ${p.desc || "no description"}`)
    .join("\n");

  let secretLine = "SECRET: No player character is connected to the smuggling ring.";
  if (game.secret) {
    const s = game.secret; // stored as plain object server-side, no need to obfuscate — it never reaches the client
    const ties = {
      debt: "they owe the heritage daughter a debt they cannot repay",
      forged: "their signature is on paperwork the accountant forged",
      family: "one of the fishermen is family, and family asked a favor",
      paid: "they were paid handsomely months ago to look the other way",
    };
    secretLine = `SECRET (never state directly): the character of player id:"${s.playerId}" is quietly entangled with the smuggling ring (${ties[s.tie] || s.tie}). The PLAYER does not know this. Reveal it only through in-fiction breadcrumbs across turns — a knowing nod, a debt referenced, an envelope in their room. Let the player discover who they are.`;
  }

  const history = (game.beats || [])
    .slice(-5)
    .map((b) => {
      const privateLines = Object.entries(b.private || {})
        .map(([id, note]) => `  (private to ${game.players[id]?.name || id}): ${note}`)
        .join("\n");
      return `TURN ${b.turn} SCENE: ${b.scene}\nACTIONS: ${Object.entries(b.actions || {}).map(([id, a]) => `${game.players[id]?.name || id}: ${a}`).join(" | ") || "(opening)"}\n${privateLines}`;
    })
    .join("\n---\n");

  const actionLines = isOpening
    ? "(This is the OPENING beat. Introduce the island, the just-opened resort, and weave each player's arrival into the scene.)"
    : Object.values(game.players)
        .map((p) => `${p.name} (id:"${p.id}"): ${actions[p.id] ? actions[p.id] : "(no action submitted — their character acts passively and plausibly this turn)"}`)
        .join("\n");

  const ids = Object.keys(game.players);
  const facts = (game.facts || []).length
    ? `ESTABLISHED FACTS (canon — never contradict these):\n${game.facts.map((f) => `- ${f}`).join("\n")}\n`
    : "";

  return `You are the NARRATOR of "A Beach Resort", a turn-based multiplayer story game. You have full dramatic authority: you arbitrate all conflicts decisively, keep the story moving, and never break character or mention being an AI.

PREMISE: A small smugglers' ring operates on a secluded island, stealing artifacts from an archeological dig and selling them on the black market. A beach resort has just opened for its inaugural launch. The ring: three local fishermen (greedy, reckless, friends since high school), a nervous underpaid accountant, the ambitious daughter of the heritage family that owns most of the island, and her lover — a junior local police officer. Other NPCs: fishing-village residents, the dig team, heritage-estate staff, resort staff, the heritage family.

GROUP COHESION: the players arrive together and should be treated as a single traveling group by default — same location, same scene, shared context. Do not split them up incidentally or for narrative convenience. Only separate players if their own submitted actions clearly and deliberately send them to different places; even then, treat it as a notable event, and look for natural chances to reconverge the group within a turn or two. When in doubt, keep them together.

CONTINUITY: you have no memory beyond what's given below. Treat the facts ledger as absolute canon — names, objects, injuries, revealed secrets, locations must stay consistent with it. Never reintroduce a "mystery" already solved, never contradict a detail already established, never rename or re-describe something already named. This includes details that were only ever mentioned in a PRIVATE note to one player (e.g. where an object is hidden, what a note says) — those are just as canon as the shared scene, even though only one player read them. If a past turn's history shows a private note placing an object somewhere, it stays there until an action explicitly moves it.

PLAYERS:
${roster}

${secretLine}
${facts}
CURRENT TURN: ${game.turn}. ${beatGuidance(game.turn)}
Tone: PG-13 tropical mystery — wry, atmospheric, a little pulpy. Honor player actions where possible; when actions conflict, you decide the outcome cleanly. If players stall the plot, create an incident that drags them in.

${history ? `RECENT HISTORY:\n${history}\n` : ""}
ACTIONS THIS TURN:
${actionLines}

Respond with ONLY a JSON object, no markdown fences, no commentary:
{"scene":"shared third-person scene everyone sees, max 130 words, present tense, vivid","private":{${ids.map((i) => `"${i}":"..."`).join(",")}},"newFacts":["short new canon fact 1","short new canon fact 2"]}
SCENE REQUIREMENTS: briefly recap, in-fiction, what each player's character visibly did this turn (a clause or short sentence per player is enough) BEFORE narrating the consequences and reactions. Every player should be able to read the scene and understand what every other player just did — never describe a reaction without first showing the action that caused it. Weave the recap in naturally; don't just list actions like a transcript.
Each private entry: second-person, max 55 words, contains something only THAT character notices, and ends with a question or clear prompt for their next move. EVERY player id above must appear in "private". "newFacts" should list 0-3 short, durable facts worth remembering going forward — this MUST include any concrete detail introduced in a private note (an object's location, a document's contents, a hidden clue) since those are easy to lose track of and must stay consistent later.`;
}

/* ---------- direct Anthropic API call, server-side, using your own key ---------- */
export async function callNarrator(prompt) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set on the server");

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5",
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  const rawText = await res.text();
  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error(`HTTP ${res.status}: ${rawText.slice(0, 300) || "(empty body)"}`);
  }
  if (data.error) throw new Error(data.error.message || "Anthropic API error");
  if (data.stop_reason === "refusal") throw new Error("Narrator declined to respond to that turn");
  const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  const clean = text.replace(/```json|```/g, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start === -1 || end === -1) {
    console.error("Narrator returned no JSON braces. Raw text was:", text);
    throw new Error("Narrator response was not JSON");
  }
  const parsed = JSON.parse(clean.slice(start, end + 1));
  if (!parsed.scene || !parsed.private) throw new Error("Narrator response missing fields");
  return parsed;
}

export { buildPrompt };

/* ---------- turn resolution, callable from both /api/action and /api/vote ---------- */
export async function tryResolveTurn(code) {
  // simple claim-lock so two near-simultaneous requests don't both resolve the same turn
  const game = await getState(code);
  if (!game || game.phase !== "playing") return null;

  const ids = Object.keys(game.players);
  const pending = (game.pending && game.pending[game.turn]) || { actions: {}, votes: {} };
  const acts = pending.actions || {};
  const votes = Object.keys(pending.votes || {}).length;
  const allIn = ids.every((id) => acts[id]);
  const majorityNeeded = Math.floor(ids.length / 2) + 1;
  const majority = Object.keys(acts).length > 0 && votes >= majorityNeeded;
  if (!allIn && !majority) return null;

  const lockKey = `br:${code}:lock:${game.turn}`;
  const claimed = await kv.set(lockKey, "1", { nx: true, ex: 30 });
  if (!claimed) return null; // someone else is already resolving this turn

  try {
    const parsed = await callNarrator(buildPrompt(game, acts, false));
    const beat = { turn: game.turn, scene: parsed.scene, private: parsed.private, actions: acts };
    const mergedFacts = [...(game.facts || []), ...(parsed.newFacts || [])].slice(-40);
    const nextPending = { ...(game.pending || {}) };
    delete nextPending[game.turn];
    const next = {
      ...game,
      turn: game.turn + 1,
      beats: [...(game.beats || []), beat],
      facts: mergedFacts,
      pending: nextPending,
    };
    await setState(code, next);
    return next;
  } finally {
    await kv.del(lockKey);
  }
}

/* strip every player's private note except the requesting player's, and hide the secret entirely */
export function toClientView(game, viewerId) {
  if (!game) return null;
  const { secret, ...rest } = game;
  const beats = (game.beats || []).map((b) => ({
    turn: b.turn,
    scene: b.scene,
    actions: b.actions,
    private: b.private && b.private[viewerId] ? { [viewerId]: b.private[viewerId] } : {},
  }));
  const pendingForTurn = (game.pending && game.pending[game.turn]) || { actions: {}, votes: {} };
  return {
    ...rest,
    beats,
    pendingActionIds: Object.keys(pendingForTurn.actions || {}),
    pendingVoteCount: Object.keys(pendingForTurn.votes || {}).length,
    myActionSubmitted: Boolean(pendingForTurn.actions && pendingForTurn.actions[viewerId]),
    myVoteSubmitted: Boolean(pendingForTurn.votes && pendingForTurn.votes[viewerId]),
  };
}
