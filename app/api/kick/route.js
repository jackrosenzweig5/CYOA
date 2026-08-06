import { NextResponse } from "next/server";
import { getState, setState, tryResolveTurn, toClientView } from "../../../lib/game";

export async function POST(req) {
  const { code, playerId, targetId } = await req.json();
  const c = (code || "").toUpperCase();
  const state = await getState(c);
  if (!state) return NextResponse.json({ error: "No island found at that code" }, { status: 404 });
  if (state.hostId !== playerId) {
    return NextResponse.json({ error: "Only the host can remove a player" }, { status: 403 });
  }
  if (targetId === state.hostId) {
    return NextResponse.json({ error: "The host can't remove themself — end the island instead" }, { status: 400 });
  }
  if (!state.players[targetId]) {
    return NextResponse.json({ error: "That player is already gone" }, { status: 404 });
  }

  delete state.players[targetId];
  if (state.pending && state.pending[state.turn]) {
    delete state.pending[state.turn].actions[targetId];
    delete state.pending[state.turn].votes[targetId];
  }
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
