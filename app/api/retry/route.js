import { NextResponse } from "next/server";
import { getState, tryResolveTurn, toClientView } from "../../../lib/game";

export async function POST(req) {
  const { code, playerId } = await req.json();
  const c = (code || "").toUpperCase();
  const state = await getState(c);
  if (!state) return NextResponse.json({ error: "No island found at that code" }, { status: 404 });

  try {
    const resolved = await tryResolveTurn(c);
    const finalState = resolved || (await getState(c));
    return NextResponse.json({ game: toClientView(finalState, playerId) });
  } catch (e) {
    return NextResponse.json({ error: e.message || "The Narrator lost the thread" }, { status: 502 });
  }
}
