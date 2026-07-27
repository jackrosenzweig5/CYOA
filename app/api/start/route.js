import { NextResponse } from "next/server";
import { getState, setState, buildPrompt, callNarrator, toClientView } from "../../../lib/game";

export async function POST(req) {
  const { code, playerId } = await req.json();
  const c = (code || "").toUpperCase();
  const state = await getState(c);
  if (!state) return NextResponse.json({ error: "No island found at that code" }, { status: 404 });
  if (state.hostId !== playerId) return NextResponse.json({ error: "Only the host can begin the story" }, { status: 403 });
  if (state.phase !== "lobby") return NextResponse.json({ error: "Already started" }, { status: 409 });

  const ids = Object.keys(state.players);
  let secret = null;
  if (ids.length >= 3 && Math.random() < 0.65) {
    const chosen = ids[Math.floor(Math.random() * ids.length)];
    const ties = ["debt", "forged", "family", "paid"];
    secret = { playerId: chosen, tie: ties[Math.floor(Math.random() * ties.length)] };
  }

  const staged = { ...state, secret, phase: "playing", turn: 1 };

  try {
    const parsed = await callNarrator(buildPrompt(staged, {}, true));
    const beat = { turn: 1, scene: parsed.scene, private: parsed.private, actions: {} };
    const next = { ...staged, turn: 2, beats: [beat], facts: [...(staged.facts || []), ...(parsed.newFacts || [])] };
    await setState(c, next);
    return NextResponse.json({ game: toClientView(next, playerId) });
  } catch (e) {
    return NextResponse.json({ error: e.message || "The Narrator failed to open the story" }, { status: 502 });
  }
}
