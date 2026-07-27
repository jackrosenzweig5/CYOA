import { NextResponse } from "next/server";
import { getState, toClientView } from "../../../lib/game";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get("code") || "").toUpperCase();
  const playerId = searchParams.get("playerId") || "";
  if (!code) return NextResponse.json({ error: "code is required" }, { status: 400 });

  const state = await getState(code);
  if (!state) return NextResponse.json({ error: "No island found at that code" }, { status: 404 });

  return NextResponse.json({ game: toClientView(state, playerId) });
}
