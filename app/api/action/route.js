import { NextResponse } from "next/server";
import { getState, setState, tryResolveTurn, toClientView } from "../../../lib/game";

export async function POST(req) {
  const { code, playerId, text } = await req.json();
  const c = (code || "").toUpperCase();
  if (!text || !text.trim()) return NextResponse.json({ error: "Action text is required" }, { status: 400 });

  const state = await getState(c);
  if (!state) return NextResponse.json({ error: "No island found at that code" }, { status: 404 });
  if (!state.players[playerId]) return NextResponse.json({ error: "You've been removed from this island" }, { status: 403 });
  if (state.phase !== "playing") return NextResponse.json({ error: "Game is not in play" }, { status: 409 });

  state.pending = state.pending || {};
  state.pending[state.turn] = state.pending[state.turn] || { actions: {}, votes: {} };
  state.pending[state.turn].actions[playerId] = text.trim().slice(0, 300);
  await setState(c, state);

  let result;
  try {
    result = await tryResolveTurn(c);
  } catch (e) {
    return NextResponse.json({ error: e.message || "The Narrator lost the thread" }, { status: 502 });
  }

  const finalState = result || (await getState(c));
  return NextResponse.json({ game: toClientView(finalState, playerId) });
}
