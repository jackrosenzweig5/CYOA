import { NextResponse } from "next/server";
import { getState, toClientView, tryResolveTurn } from "../../../lib/game";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get("code") || "").toUpperCase();
  const playerId = searchParams.get("playerId") || "";
  if (!code) return NextResponse.json({ error: "code is required" }, { status: 400 });

  let state = await getState(code);
  if (!state) return NextResponse.json({ error: "No island found at that code" }, { status: 404 });
  if (playerId && !state.players[playerId]) {
    return NextResponse.json({ error: "You've been removed from this island" }, { status: 403 });
  }

  // Self-healing: if everyone's already submitted (or majority voted) but the last
  // resolve attempt failed, polling itself retries — no new submission required.
  if (state.phase === "playing") {
    try {
      const resolved = await tryResolveTurn(code);
      if (resolved) state = resolved;
    } catch (e) {
      // swallow here — GET is a read, we don't want polling to surface a hard error
      // to every viewer; the manual Retry button surfaces it explicitly instead.
    }
  }

  return NextResponse.json({ game: toClientView(state, playerId) });
}
