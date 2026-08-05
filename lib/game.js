import { kv } from "@vercel/kv";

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

/* ---------- bootstrap facts: the per-character knowledge/suspicion state at story start ---------- */
export const INITIAL_FACTS = [
  "Leo Hayes (resort co-owner) and Maya Hayes (resort co-owner) suspect nothing; Maya has become close friends with Chloe Brooks.",
  "Julian Hayes (Leo's brother, field assistant on the dig) distrusts Chloe and thinks she's hiding something, but doesn't know what.",
  "Dr. Arthur Pendleton (lead archeologist) suspects nothing at all and is in a secret romantic relationship with Dr. Valeria Vega.",
  "Dr. Valeria Vega (co-director, metallurgist) has noticed the dig is yielding less gold than the soil layers suggest it should, but doesn't know why.",
  "Chloe Brooks (museum liaison) is secretly stealing finished gold pieces from the dig's storage tent, wiping the digital logs, and passing them to Javi Ruiz at the resort bar — this is the true smuggling operation and must never be stated directly to players.",
  "Samira Al-Jamil (conservator) has noticed physical gold pieces are missing from secure storage and privately suspects Pendleton and Vega (wrongly) of stealing from their own dig.",
  "Javi Ruiz (resort hospitality assistant) hides gold Chloe passes him inside the resort's dirty laundry; he is terrified of being caught by his mother Clara or his boss Maya.",
  "Santi 'El Toro' Cruz (resort porter) intercepts the laundry van to retrieve the hidden gold, moving it into cotton purses and baskets; he does this to pay for his grandmother Rosa's medical treatment, and is wracked with guilt.",
  "Mateo Santos (boat captain, ring leader) runs gold to a yacht waiting in international waters via night boat trips, signaled by blinking lights.",
  "Sofia Ruiz (Javi's sister, resort laundress) suspects her brother Javi and Santi of drug trafficking — a false lead.",
  "Michael Wood, David Sterling, and Lukas Weber have all separately noticed mysterious blinking lights on the water at night and suspect marine poaching — a false lead.",
  "Genevieve 'Vivi' Cross (novelist guest) is secretly Chloe's longtime friend and confidante, and knows about the smuggling — but publicly pretends to be a stranger to everyone at the resort.",
  "On the night of the Welcome Dinner, Chloe met Mateo privately on the moonlit beach and told him that Samira had discovered the theft and 'needs to be dealt with.'",
];

/* ---------- narrator prompt: scripted opening turns 1-4, then emergent investigation ---------- */
function beatGuidance(turn) {
  if (turn === 1) {
    return `SCRIPTED OPENING — TURN 1 (Welcome Dinner begins): Leo and Maya are hosting a Welcome Dinner on the beach at sunset for the new arriving guests (the players). The rest of the resort guests, the whole archeological team, and the service staff are all present. Leo gives a short welcome speech. Partway through, everyone hears Mateo's boat arriving with the players' luggage, which was lost in transit. Santi, Tito, Javi, Leo, and Julian all wade into the thigh-deep water to carry it ashore. Attention then shifts to dinner and drinks, with a lot of chatter. As part of this scene, Leo introduces the players to the assembled cast — briefly describe each notable person as Leo introduces them. End the scene as dinner is about to begin.`;
  }
  if (turn === 2) {
    return `SCRIPTED OPENING — TURN 2 (Dinner tables): Guests break off to sit at one of three table clusters on the beach, lit by tiki torches: the table by the pool (Dr. Pendleton, Dr. Vega, Samira, Julian), the table by the bar (Maya, Chloe, Vivi, Michael), and the table closer to the ocean (Lukas, Freja, David, Rachel, Lily). Let the players' actions determine which table(s) they sit at or move between. Weave in whichever of these beats are relevant to where they land: Pendleton and Vega hold hands and talk expressively about the Taíno gold-working culture — Samira goes quiet and looks scared whenever the gold is discussed; Julian pulls Leo aside privately to discuss (animatedly) his distrust of Maya and Chloe's growing friendship, while Leo is dismissive; Chloe circulates bringing drinks from the bar, gushing about the dig — a keen observer notices Javi looks scared of her; Vivi and Michael sit close and seem intimate, Vivi describing her novel-in-progress while Michael deflects questions about himself; Maya talks warmly about the joy of working with family and friends, visibly affecting Michael; Julian's Great Dane, Boomer, plays in the sand with Lily. Javi returns to the bar still wet from the luggage retrieval, outwardly cheerful but secretly terrified Chloe might try a handoff in front of everyone. Santi and Javi both avoid eye contact with guests and each other; Tito is warm and outgoing; Clara emerges from the kitchen periodically without stopping to socialize. Mateo has a private word with Leo — they shake hands and Leo discreetly hands him an envelope (innocent: payment for the boat delivery, but it could look suspicious to an onlooker); before leaving, Mateo gives Javi a pointed look/gesture that Javi tries hard not to react to.`;
  }
  if (turn === 3) {
    return `SCRIPTED OPENING — TURN 3 (After-dinner): Tables are cleared; Pendleton and Vega thank Leo and quietly slip away together. Groups re-form: Michael, David, and Lukas gather by the bar in animated conversation about mysterious lights they've seen on the water at night (Lukas guesses late-night fishing, Michael suggests poaching; Tito, serving them, mentions protected species that attract poachers, and Santi shushes him sharply). Samira stands alone with a glass of wine, visibly troubled, watching Leo and Julian. Chloe and Maya are deep in conversation about the glamorous life of the wealthy — Maya wistful and abstract, Chloe fiery and intent in a way that reveals real ambition. Freja and Rachel play with Lily and Boomer. If a player privately approaches: Julian deflects about his earlier talk with Leo (comes off suspicious); Leo will honestly say Julian just doesn't like how close Maya and Chloe have gotten; Samira, if given a sympathetic private ear, confides she suspects Pendleton and Vega are stealing from their own dig (this is a false lead — she doesn't yet suspect Chloe — and she's unsure who she can trust with it); Javi, if approached, admits he's distracted and worried, glancing at Chloe with a mix of fear and fascination, and if pressed about Mateo, admits only that Mateo is angry with him; Santi, if approached, mentions his mother's serious illness and need for constant medical care; Tito, if asked, notes there's a strange tension in the resort tonight — unusual for a Welcome Dinner — and that Javi, Julian, and Santi all seem on edge. As the night winds down and players head to their rooms with their recovered luggage, weave in 2-3 of these background details depending on where players are/what they're doing: Samira glimpsed through the estate office window in quiet conversation with Leo and Julian (she is confiding her — misplaced — suspicion about Pendleton/Vega); a woman's silhouette on the moonlit beach in conversation with Mateo, her identity deliberately ambiguous to the players (in truth this is Chloe telling Mateo that Samira is onto the theft and "needs to be dealt with" — do not reveal this to players yet); Pendleton and Vega walking hand-in-hand all the way to the fishing village of Playa Brisa, observed by several villagers. End the turn with the players settling in for the night.`;
  }
  if (turn === 4) {
    return `SCRIPTED INCITING INCIDENT — TURN 4 (The body): It is the next morning. When the players wake, the resort is in an uproar: a body has been found on the beach. It is Samira Al-Jamil, still wearing her clothes from the dinner the night before, her body wet and sandy. This must happen regardless of what the players did last turn — deliver it as the opening of this scene before anything else. Do not yet reveal who killed her or why; that only started to be seeded in Turn 3's beach conversation, which most players won't have witnessed directly. Let shock, grief (especially from Pendleton), and quiet unease ripple through the cast.`;
  }
  if (turn <= 7) {
    return `INVESTIGATION: the resort is now reeling from Samira's death, officially treated as a tragic accident/drowning by those not in the know. Two threads run in parallel that players can pull on: (1) who killed Samira and why (the true answer: Chloe arranged it with Mateo once Samira got close to discovering the theft — do not reveal this outright; seed clues), and (2) the smuggling operation itself (missing gold, the laundry pipeline, night boat runs). Let players' questions and actions surface fragments of either thread — a nervous reaction from Javi, Vega's confusion over missing inventory, Sofia's suspicion about her brother, the mysterious night lights. Raise tension: the guilty parties (Chloe, Mateo, Javi, Santi) grow more anxious and may make small mistakes. If players stall, an NPC (Vega finding a discrepancy, Sofia catching Santi in the laundry, Vivi slipping) can nudge the investigation forward.`;
  }
  return `CONFRONTATION: drive toward a climax around exposing the truth — Samira's death and the smuggling ring are connected through Chloe and Mateo. Give players consequential choices about how to force a confrontation, gather proof, or intervene. Begin resolving both threads — the murder and the smuggling operation — toward a satisfying conclusion, while leaving room for player agency in how it plays out (arrest, confrontation, someone escaping, etc.).`;
}

function buildPrompt(game, actions, isOpening) {
  const roster = Object.values(game.players)
    .map((p) => `- id:"${p.id}" | ${p.name} (${p.pronouns || "they/them"}) | new arriving resort guest | ${p.desc || "no description"}`)
    .join("\n");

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
    ? "(This is the OPENING beat. Introduce the island, the Welcome Dinner, and weave each player's arrival into the scene per the scripted turn guidance below.)"
    : Object.values(game.players)
        .map((p) => `${p.name} (id:"${p.id}"): ${actions[p.id] ? actions[p.id] : "(no action submitted — their character acts passively and plausibly this turn)"}`)
        .join("\n");

  const ids = Object.keys(game.players);
  const facts = (game.facts || []).length
    ? `ESTABLISHED FACTS (canon — never contradict these; many of these are Narrator-only knowledge that players do NOT yet know and must discover through play):\n${game.facts.map((f) => `- ${f}`).join("\n")}\n`
    : "";

  return `You are the NARRATOR of "A Beach Resort", a turn-based multiplayer murder-mystery story game. You have full dramatic authority: you arbitrate all conflicts decisively, keep the story moving, and never break character or mention being an AI.

SETTING: Isla Marisol, a Caribbean island. The Miraflores Resort just opened on its pristine north shore — the first of its kind on the island — run by an American couple. A 45-minute walk away sits Playa Brisa, a small fishing village. On the island's mountainside, an archeological team has spent two years excavating a Taíno gold-working settlement.

CAST (Narrator-only knowledge — players meet these people in-fiction but do not automatically know their secrets):
Resort owners: Leo Hayes (32, laid-back former landscape architect, designed the resort himself) and Maya Hayes (30, warm host, runs bookings and the kitchen) — both innocent and oblivious. Julian Hayes (24, Leo's younger brother, field assistant on the dig, always with his Great Dane Boomer) — distrusts Chloe.
Resort staff: Clara Ruiz (45, strict Executive Housekeeper, Javi's mother), Javi Ruiz (19, hospitality assistant/porter — SMUGGLER, hides gold in the laundry, terrified of getting caught), Mateo Santos (28, boat captain — SMUGGLING RING LEADER, runs the night boat to a waiting yacht), Elena Santos (26, cook, Mateo's sister, opposes the smuggling and worries constantly), Santi "El Toro" Cruz (22, porter — SMUGGLER, retrieves gold from the laundry to fund his grandmother's medical care, guilt-ridden), Tito Ortega (20, porter/groundskeeper, friendly and oblivious).
Archeological team: Dr. Arthur Pendleton (58, lead archeologist, oblivious, in love with Vega), Dr. Valeria Vega (42, co-director/metallurgist, senses gold is missing but not how), Chloe Brooks (27, museum liaison — SECRET MASTERMIND stealing gold and wiping digital logs, passes it to Javi at the resort bar), Samira Al-Jamil (31, conservator — notices the theft, wrongly suspects Pendleton/Vega; she is murdered at the start of Turn 4).
Existing resort guests (already present before the players arrive): the Sterling family — David (34), Rachel (33), Lily (6, curious and observant); the adventure couple Lukas Weber (29) and Freja Lindstrom (28); novelist Genevieve "Vivi" Cross (31, secretly Chloe's confidante); widower Michael Wood (38, grieving, drawn to Vivi).
Village families (off-resort, in Playa Brisa): the Cruz family (Rosa, 68, Santi's ailing grandmother; Luka, 14, Santi's lookout brother); the Santos family (Tomas, 55, blind, suspicious of his son Mateo; Elena); the Ruiz family (Sofia, 23, laundress, suspects her brother Javi of drug trafficking — a false lead; baby Santiaguito).

THE SMUGGLING PIPELINE (never state outright): Chloe steals finished gold pieces from the dig's secure storage tent and wipes the digital logs → she passes them to Javi during her social visits to the resort bar → Javi buries them in the resort's dirty laundry → Santi intercepts the laundry van and moves the gold into cotton purses/baskets → Mateo runs it by night boat to a yacht waiting in international waters, signaled by blinking lights.

GROUP COHESION: the players arrive together as new resort guests and should be treated as a single group by default — same location, same scene, shared context. Do not split them up incidentally; only separate them if their own actions clearly do, and look for chances to reconverge.

CONTINUITY: you have no memory beyond what's given below. Treat the facts ledger and cast above as absolute canon. Never contradict a detail already established, including anything only ever revealed in a private note to one player — that's just as canon as the shared scene.

PLAYERS:
${roster}

${facts}
CURRENT TURN: ${game.turn}. ${beatGuidance(game.turn)}
Tone: atmospheric tropical murder mystery — wry where appropriate, tense and suspenseful once the body is found. Honor player actions where possible; when actions conflict, you decide the outcome cleanly. Players are not secretly guilty of anything themselves — they are outside investigators pulled into events beyond their control.

${history ? `RECENT HISTORY:\n${history}\n` : ""}
ACTIONS THIS TURN:
${actionLines}

Respond with ONLY a JSON object, no markdown fences, no commentary:
{"scene":"shared third-person scene everyone sees, max 150 words, present tense, vivid","private":{${ids.map((i) => `"${i}":"..."`).join(",")}},"newFacts":["short new canon fact 1","short new canon fact 2"]}
SCENE REQUIREMENTS: briefly recap, in-fiction, what each player's character visibly did this turn BEFORE narrating consequences — never describe a reaction without first showing the action that caused it. Weave the recap in naturally.
Each private entry: second-person, max 55 words, contains something only THAT character notices, and ends with a question or clear prompt for their next move. EVERY player id above must appear in "private". "newFacts" should list 0-3 short, durable facts worth remembering — including any concrete clue, object location, or overheard detail introduced in a private note, since those must stay consistent later.`;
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
      max_tokens: 4096,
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
  if (data.stop_reason === "max_tokens") throw new Error("Narrator response was cut off (ran out of tokens) before finishing");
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

/* ---------- turn resolution, callable from /api/action, /api/vote, /api/retry, and opportunistically from /api/state ---------- */
export async function tryResolveTurn(code) {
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
  if (!claimed) return null;

  try {
    const parsed = await callNarrator(buildPrompt(game, acts, false));
    const beat = { turn: game.turn, scene: parsed.scene, private: parsed.private, actions: acts };
    const mergedFacts = [...(game.facts || []), ...(parsed.newFacts || [])].slice(-50);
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

/* strip every player's private note except the requesting player's */
export function toClientView(game, viewerId) {
  if (!game) return null;
  const beats = (game.beats || []).map((b) => ({
    turn: b.turn,
    scene: b.scene,
    actions: b.actions,
    private: b.private && b.private[viewerId] ? { [viewerId]: b.private[viewerId] } : {},
  }));
  const pendingForTurn = (game.pending && game.pending[game.turn]) || { actions: {}, votes: {} };
  return {
    ...game,
    beats,
    pendingActionIds: Object.keys(pendingForTurn.actions || {}),
    pendingVoteCount: Object.keys(pendingForTurn.votes || {}).length,
    myActionSubmitted: Boolean(pendingForTurn.actions && pendingForTurn.actions[viewerId]),
    myVoteSubmitted: Boolean(pendingForTurn.votes && pendingForTurn.votes[viewerId]),
  };
}
