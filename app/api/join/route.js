import { NextResponse } from "next/server";
import { uid, getState, setState } from "../../../lib/game";

export async function POST(req) {
  const body = await req.json();
  const { code, name, desc, pronouns } = body;
  const c = (code || "").trim().toUpperCase();
  if (!c) return NextResponse.json({ error: "Room code is required" }, { status: 400 });
  if (!name || !name.trim()) return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const state = await getState(c);
  if (!state) return NextResponse.json({ error: "No island found at that code" }, { status: 404 });
  if (state.phase !== "lobby") return NextResponse.json({ error: "That story has already set sail — joins lock once play begins" }, { status: 409 });

  const trimmedName = name.trim().slice(0, 30);
  const nameTaken = Object.values(state.players).some((p) => p.name.toLowerCase() === trimmedName.toLowerCase());
  if (nameTaken) {
    return NextResponse.json({ error: `Someone named "${trimmedName}" is already on this island — pick a different name, or ask the host to remove the old entry first` }, { status: 409 });
  }

  const id = uid();
  const player = { id, name: trimmedName, role: "guest", desc: (desc || "").trim().slice(0, 140), pronouns: pronouns || "they/them" };
  state.players[id] = player;
  await setState(c, state);
  return NextResponse.json({ code: c, playerId: id });
}
