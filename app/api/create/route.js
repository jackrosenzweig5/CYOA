import { NextResponse } from "next/server";
import { roomCode, uid, setState } from "../../../lib/game";

export async function POST(req) {
  const body = await req.json();
  const { name, role, desc, pronouns } = body;
  if (!name || !name.trim()) return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const id = uid();
  const code = roomCode();
  const player = { id, name: name.trim().slice(0, 30), role: role || "guest", desc: (desc || "").trim().slice(0, 140), pronouns: pronouns || "they/them" };
  const state = {
    code,
    hostId: id,
    phase: "lobby",
    turn: 0,
    players: { [id]: player },
    secret: null,
    beats: [],
    facts: [],
    pending: {},
  };
  await setState(code, state);
  return NextResponse.json({ code, playerId: id });
}
