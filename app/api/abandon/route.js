import { NextResponse } from "next/server";
import { getState, deleteState } from "../../../lib/game";

export async function POST(req) {
  const { code, playerId } = await req.json();
  const c = (code || "").toUpperCase();
  const state = await getState(c);
  if (!state) return NextResponse.json({ ok: true }); // already gone, treat as success
  if (state.hostId !== playerId) {
    return NextResponse.json({ error: "Only the host can end this island" }, { status: 403 });
  }
  await deleteState(c);
  return NextResponse.json({ ok: true });
}
