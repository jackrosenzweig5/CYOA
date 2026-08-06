"use client";
import { useState, useEffect, useRef, useCallback } from "react";

const POLL_MS = 3000;

async function api(path, body) {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function loadSessions() {
  try { return JSON.parse(localStorage.getItem("br_sessions") || "{}"); } catch { return {}; }
}
function saveSession(code, me) {
  const map = loadSessions();
  map[code] = me;
  localStorage.setItem("br_sessions", JSON.stringify(map));
}
function forgetSession(code) {
  const map = loadSessions();
  delete map[code];
  localStorage.setItem("br_sessions", JSON.stringify(map));
}

export default function BeachResort() {
  const [view, setView] = useState("landing");
  const [mode, setMode] = useState("create");
  const [code, setCode] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [me, setMe] = useState(null);
  const [game, setGame] = useState(null);
  const [form, setForm] = useState({ name: "", desc: "", pronouns: "" });
  const [actionText, setActionText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [resumeList, setResumeList] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showPlayers, setShowPlayers] = useState(false);
  const [inviteStatus, setInviteStatus] = useState("");
  const lastSeenTurnRef = useRef(null);

  useEffect(() => {
    const sessions = loadSessions();
    setResumeList(Object.entries(sessions).map(([c, m]) => ({ code: c, me: m })));

    const params = new URLSearchParams(window.location.search);
    const joinCode = (params.get("join") || "").toUpperCase().trim();
    if (joinCode.length === 4) {
      if (sessions[joinCode]) {
        // Already joined this island from this browser — resume instead of creating a second character.
        setCode(joinCode);
        setMe(sessions[joinCode]);
        setView("game");
      } else {
        setCode(joinCode);
        setMode("join");
        setView("char");
      }
    }
  }, []);

  useEffect(() => {
    if (!game || game.phase !== "playing") return;
    if (lastSeenTurnRef.current === null) { lastSeenTurnRef.current = game.turn; return; }
    if (game.turn !== lastSeenTurnRef.current) {
      lastSeenTurnRef.current = game.turn;
      setActionText("");
    }
  }, [game && game.turn, game && game.phase]);

  const poll = useCallback(async () => {
    if (!code || !me) return;
    try {
      const { game: g } = await api(`/api/state?code=${code}&playerId=${me.id}`);
      setGame(g);
    } catch (e) {
      const msg = String(e.message || "");
      if (msg.includes("No island found")) {
        forgetSession(code);
        setResumeList(Object.entries(loadSessions()).map(([c, m]) => ({ code: c, me: m })));
        setGame(null); setMe(null); setCode(""); setView("landing");
        setErr("This island's story has ended — the host closed it.");
      } else if (msg.includes("removed from this island")) {
        forgetSession(code);
        setResumeList(Object.entries(loadSessions()).map(([c, m]) => ({ code: c, me: m })));
        setGame(null); setMe(null); setCode(""); setView("landing");
        setErr("The host removed you from this island.");
      }
    }
  }, [code, me]);

  useEffect(() => {
    if (!code || !me) return;
    poll();
    const iv = setInterval(poll, POLL_MS);
    return () => clearInterval(iv);
  }, [code, me, poll]);

  const startCreate = () => { setMode("create"); setView("char"); };
  const startJoin = async () => {
    const c = joinInput.trim().toUpperCase();
    if (c.length !== 4) { setErr("Room codes are 4 letters."); return; }
    setCode(c); setMode("join"); setView("char"); setErr("");
  };

  const submitCharacter = async () => {
    if (!form.name.trim()) { setErr("Your character needs a name."); return; }
    setBusy(true); setErr(""); setInviteStatus("");
    try {
      if (mode === "create") {
        const { code: c, playerId } = await api("/api/create", form);
        const player = { id: playerId, ...form };
        setCode(c); setMe(player); saveSession(c, player);
      } else {
        const { code: c, playerId } = await api("/api/join", { ...form, code });
        const player = { id: playerId, ...form };
        setMe(player); saveSession(c, player);
      }
      setView("game");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const startGame = async () => {
    setBusy(true); setErr("");
    try {
      const { game: g } = await api("/api/start", { code, playerId: me.id });
      setGame(g);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const submitAction = async () => {
    if (!actionText.trim()) return;
    setBusy(true); setErr("");
    try {
      const { game: g } = await api("/api/action", { code, playerId: me.id, text: actionText });
      setGame(g);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const voteAdvance = async () => {
    setBusy(true); setErr("");
    try {
      const { game: g } = await api("/api/vote", { code, playerId: me.id });
      setGame(g);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const retryNarrator = async () => {
    setBusy(true); setErr("");
    try {
      const { game: g } = await api("/api/retry", { code, playerId: me.id });
      setGame(g);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const doResume = (r) => { setCode(r.code); setMe(r.me); setView("game"); };

  const kickPlayer = async (targetId, targetName) => {
    if (!window.confirm(`Remove ${targetName} from this island?`)) return;
    setBusy(true); setErr("");
    try {
      const { game: g } = await api("/api/kick", { code, playerId: me.id, targetId });
      setGame(g);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const abandonIsland = async () => {
    if (!window.confirm(`End this island for everyone? This can't be undone.`)) return;
    setBusy(true); setErr("");
    try {
      await api("/api/abandon", { code, playerId: me.id });
      forgetSession(code);
      setResumeList(Object.entries(loadSessions()).map(([c, m]) => ({ code: c, me: m })));
      setGame(null); setMe(null); setCode(""); setView("landing"); setInviteStatus("");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const inviteFriends = async () => {
    const link = `${window.location.origin}${window.location.pathname}?join=${game.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "A Beach Resort", text: "Join our island on A Beach Resort:", url: link });
        setInviteStatus("shared");
      } catch (e) {
        // cancelled — no-op
      }
    } else if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(`Join our island on A Beach Resort:\n${link}`);
        setInviteStatus("copied");
        setTimeout(() => setInviteStatus(""), 2500);
      } catch (e) {
        setInviteStatus("failed");
        setTimeout(() => setInviteStatus(""), 2500);
      }
    } else {
      setInviteStatus("failed");
      setTimeout(() => setInviteStatus(""), 2500);
    }
  };

  const isHost = game && me && game.hostId === me.id;
  const latest = game && game.beats && game.beats.length ? game.beats[game.beats.length - 1] : null;
  const myPrivate = latest ? latest.private?.[me?.id] : null;
  const playerCount = game ? Object.keys(game.players).length : 0;
  const submitted = game ? game.myActionSubmitted : false;
  const iVoted = game ? game.myVoteSubmitted : false;
  const waitingOn = game && game.phase === "playing"
    ? Object.values(game.players).filter((p) => !(game.pendingActionIds || []).includes(p.id))
    : [];
  const majorityNeeded = Math.floor(playerCount / 2) + 1;
  const votesRemaining = game ? Math.max(0, majorityNeeded - game.pendingVoteCount) : 0;

  return (
    <div className="br-root">
      <style>{css}</style>

      {view === "landing" && (
        <div className="shell">
          <header className="hero">
            <div className="eyebrow">Isla Marisol. A resort. A murder.</div>
            <h1>A Beach<br />Resort</h1>
            <p className="tag">A turn-based murder-mystery story game for 3+ friends, anywhere in the world. You're new guests arriving for a resort's inaugural Welcome Dinner — an AI Narrator runs everyone else on the island.</p>
          </header>

          {resumeList.length > 0 && (
            <div className="resumelist">
              {resumeList.map((r) => (
                <button key={r.code} className="btn ghost" onClick={() => doResume(r)}>
                  Resume {r.code} as {r.me?.name}
                </button>
              ))}
            </div>
          )}

          <button className="btn primary" onClick={startCreate}>Open a new island</button>

          <div className="joinrow">
            <input className="input code" value={joinInput} onChange={(e) => setJoinInput(e.target.value.toUpperCase())} placeholder="CODE" maxLength={4} />
            <button className="btn" onClick={startJoin}>Join</button>
          </div>
          {err && <div className="err">{err}</div>}
        </div>
      )}

      {view === "char" && (
        <div className="shell">
          <div className="eyebrow">{mode === "create" ? "You'll host this island" : `Joining island ${code}`}</div>
          <h2 className="h2">Who arrives at the Welcome Dinner?</h2>
          <p className="tag">You're a new guest at the Miraflores Resort's inaugural Welcome Dinner — no need to pick a role, just who you are.</p>

          <label className="lbl">Character name</label>
          <input className="input" value={form.name} maxLength={30} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Marisol Vane" />

          <label className="lbl">Pronouns</label>
          <div className="pronounrow">
            {["she/her", "he/him", "they/them"].map((p) => (
              <button key={p} className={"pronounbtn" + (form.pronouns === p ? " sel" : "")} onClick={() => setForm({ ...form, pronouns: p })}>{p}</button>
            ))}
          </div>

          <label className="lbl">One line about them (optional)</label>
          <input className="input" value={form.desc} maxLength={140} onChange={(e) => setForm({ ...form, desc: e.target.value })} placeholder="Travels light. Asks too many questions." />

          <button className="btn primary" disabled={busy} onClick={submitCharacter}>
            {busy ? "Boarding…" : mode === "create" ? "Create island" : "Step off the boat"}
          </button>
          {err && <div className="err">{err}</div>}
        </div>
      )}

      {view === "game" && game && (
        <div className="shell">
          <div className="topbar">
            <span className="codechip">{game.code}</span>
            <span className="turnchip">{game.phase === "lobby" ? "Lobby" : `Turn ${latest ? latest.turn : game.turn}`}</span>
          </div>

          {game.phase === "lobby" && (
            <>
              <h2 className="h2">Who's arrived on the island</h2>
              <ul className="roster">
                {Object.values(game.players).map((p) => (
                  <li key={p.id}>
                    <span><strong>{p.name}</strong>{p.id === game.hostId && <span className="hosttag">host</span>}</span>
                    {isHost && p.id !== game.hostId && (
                      <button className="kickbtn" onClick={() => kickPlayer(p.id, p.name)} disabled={busy}>Remove</button>
                    )}
                  </li>
                ))}
              </ul>
              <p className="hint">Share code <strong>{game.code}</strong> with your friends. Best with 3+ players.</p>
              <button className="btn ghost" onClick={inviteFriends}>
                {inviteStatus === "copied" ? "Copied! Paste it anywhere"
                  : inviteStatus === "shared" ? "Shared!"
                  : inviteStatus === "failed" ? `Couldn't share — code is ${game.code}`
                  : "Invite friends"}
              </button>
              {isHost ? (
                <button className="btn primary" disabled={busy || playerCount < 2} onClick={startGame}>
                  {busy ? "The Narrator clears their throat…" : playerCount < 2 ? "Waiting for players…" : "Begin the story"}
                </button>
              ) : <p className="hint">Waiting for the host to begin…</p>}
              {isHost && (
                <button className="btn ghost danger" onClick={abandonIsland} disabled={busy}>
                  End this island
                </button>
              )}
              {err && <div className="err">{err}</div>}
            </>
          )}

          {game.phase === "playing" && latest && (
            <>
              <div className="postcard">
                <div className="postmark">Turn {latest.turn}</div>
                <p className="scene">{latest.scene}</p>
              </div>

              {myPrivate && (
                <div className="privatenote">
                  <div className="notelabel">Only you notice</div>
                  <p>{myPrivate}</p>
                </div>
              )}

              {!submitted ? (
                <div className="actionbox">
                  <label className="lbl">What does {me.name} do?</label>
                  <textarea className="input area" rows={3} maxLength={300} value={actionText} onChange={(e) => setActionText(e.target.value)} placeholder="What do you do, say, or investigate this turn?" />
                  <button className="btn primary" onClick={submitAction} disabled={!actionText.trim() || busy}>{busy ? "Committing…" : "Commit action"}</button>
                </div>
              ) : (
                <div className="waiting">
                  <p>Action committed. {waitingOn.length ? `Waiting on: ${waitingOn.map((p) => p.name).join(", ")}` : "The Narrator is writing…"}</p>
                  {waitingOn.length > 0 && !iVoted && (
                    <button className="btn ghost" onClick={voteAdvance} disabled={busy}>
                      Vote to advance without them — {votesRemaining} more {votesRemaining === 1 ? "vote" : "votes"} needed
                    </button>
                  )}
                  {iVoted && waitingOn.length > 0 && (
                    <p className="hint">
                      Your vote is in — {votesRemaining > 0 ? `${votesRemaining} more ${votesRemaining === 1 ? "vote" : "votes"} needed to advance.` : "advancing…"}
                    </p>
                  )}
                  {waitingOn.length === 0 && (
                    <button className="btn ghost" onClick={retryNarrator} disabled={busy}>
                      {busy ? "Retrying…" : "Taking a while? Retry the Narrator"}
                    </button>
                  )}
                </div>
              )}

              {err && <div className="err">{err}</div>}

              {game.beats.length > 1 && (
                <div className="history">
                  <button className="btn ghost" onClick={() => setShowHistory(!showHistory)}>
                    {showHistory ? "Hide" : "Show"} the story so far ({game.beats.length - 1} earlier {game.beats.length === 2 ? "turn" : "turns"})
                  </button>
                  {showHistory && game.beats.slice(0, -1).map((b) => (
                    <div className="histbeat" key={b.turn}>
                      <div className="postmark small">Turn {b.turn}</div>
                      <p className="scene small">{b.scene}</p>
                      {b.private?.[me.id] && <p className="histpriv">You noticed: {b.private[me.id]}</p>}
                    </div>
                  ))}
                </div>
              )}

              {isHost && (
                <div className="playermgmt">
                  <button className="btn ghost" onClick={() => setShowPlayers(!showPlayers)}>
                    {showPlayers ? "Hide" : "Manage"} players
                  </button>
                  {showPlayers && (
                    <ul className="roster">
                      {Object.values(game.players).map((p) => (
                        <li key={p.id}>
                          <span><strong>{p.name}</strong>{p.id === game.hostId && <span className="hosttag">host</span>}</span>
                          {p.id !== game.hostId && (
                            <button className="kickbtn" onClick={() => kickPlayer(p.id, p.name)} disabled={busy}>Remove</button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {isHost && (
                <button className="btn ghost danger" onClick={abandonIsland} disabled={busy}>
                  End this island
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

const css = `
:root{
  --lagoon:#0E2A30; --lagoon2:#123840; --seafoam:#9AD1C3; --sand:#F0E7D4;
  --lamplight:#F5C664; --coral:#E4614F; --ink:#0A1F24;
}
.br-root{min-height:100vh;background:radial-gradient(1200px 600px at 80% -10%, #16424b 0%, transparent 60%),var(--lagoon);
  color:var(--sand);font-family:'Karla',system-ui,sans-serif;display:flex;justify-content:center;padding:20px 16px 60px;}
.shell{width:100%;max-width:520px;display:flex;flex-direction:column;gap:16px;}
.hero{margin:24px 0 8px;}
.eyebrow{font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:var(--seafoam);margin-bottom:10px;}
h1{font-family:'Fraunces',Georgia,serif;font-weight:900;font-size:clamp(44px,12vw,64px);line-height:.95;margin:0 0 14px;color:var(--sand);}
.h2{font-family:'Fraunces',Georgia,serif;font-weight:700;font-size:26px;margin:4px 0;}
.tag{color:#cfe3dc;line-height:1.55;margin:0;font-size:15px;}
.btn{font-family:'Karla',sans-serif;font-weight:700;font-size:15px;border:1.5px solid var(--seafoam);background:transparent;color:var(--seafoam);
  border-radius:10px;padding:13px 18px;cursor:pointer;transition:transform .12s ease, background .12s ease;}
.btn:hover{background:rgba(154,209,195,.12);}
.btn:disabled{opacity:.45;cursor:default;}
.btn.primary{background:var(--lamplight);border-color:var(--lamplight);color:var(--ink);}
.btn.ghost{border-color:rgba(154,209,195,.4);font-weight:500;font-size:13px;padding:9px 14px;}
.btn.ghost.danger{border-color:rgba(228,97,79,.4);color:var(--coral);}
.btn.ghost.danger:hover{background:rgba(228,97,79,.1);}
.joinrow{display:flex;gap:10px;}
.resumelist{display:flex;flex-direction:column;gap:8px;}
.input{background:var(--lagoon2);border:1.5px solid rgba(154,209,195,.35);border-radius:10px;color:var(--sand);
  padding:12px 14px;font-size:16px;font-family:'Karla',sans-serif;width:100%;box-sizing:border-box;}
.input.code{max-width:120px;text-transform:uppercase;letter-spacing:.35em;font-weight:700;text-align:center;}
.input.area{resize:vertical;line-height:1.5;}
.lbl{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--seafoam);margin-bottom:-8px;}
.pronounrow{display:flex;gap:8px;}
.pronounbtn{background:var(--lagoon2);border:1.5px solid rgba(154,209,195,.25);border-radius:50px;padding:8px 16px;color:var(--sand);
  font-size:13px;font-family:'Karla',sans-serif;cursor:pointer;}
.pronounbtn.sel{border-color:var(--lamplight);color:var(--lamplight);}
.err{color:var(--coral);font-size:14px;line-height:1.5;background:rgba(228,97,79,.1);border:1px solid rgba(228,97,79,.35);border-radius:10px;padding:10px 14px;}
.topbar{display:flex;justify-content:space-between;align-items:center;}
.codechip{font-weight:700;letter-spacing:.3em;color:var(--lamplight);border:1px dashed rgba(245,198,100,.5);border-radius:8px;padding:5px 10px;font-size:13px;}
.turnchip{font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--seafoam);}
.roster{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:8px;}
.roster li{background:var(--lagoon2);border-radius:10px;padding:11px 14px;font-size:15px;color:#dfeae4;display:flex;justify-content:space-between;align-items:center;gap:10px;}
.playermgmt{display:flex;flex-direction:column;gap:10px;}
.kickbtn{background:transparent;border:1px solid rgba(228,97,79,.4);color:var(--coral);border-radius:8px;padding:5px 10px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;flex-shrink:0;}
.kickbtn:hover{background:rgba(228,97,79,.1);}
.kickbtn:disabled{opacity:.45;cursor:default;}
.hosttag{margin-left:8px;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--lamplight);}
.hint{color:#a9c6be;font-size:14px;line-height:1.5;margin:0;}
.postcard{position:relative;background:var(--sand);color:var(--ink);border-radius:6px;padding:22px 20px 20px;box-shadow:0 6px 24px rgba(0,0,0,.35);
  border-image:repeating-linear-gradient(45deg,var(--coral) 0 8px,var(--sand) 8px 16px,#2c6e8a 16px 24px,var(--sand) 24px 32px) 6;border-width:6px;border-style:solid;}
.postmark{position:absolute;top:10px;right:12px;font-family:'Fraunces',serif;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#7a6a4d;
  border:1.5px solid #b9a87f;border-radius:50px;padding:4px 10px;transform:rotate(6deg);}
.postmark.small{position:static;display:inline-block;margin-bottom:6px;transform:none;color:var(--seafoam);border-color:rgba(154,209,195,.4);}
.scene{font-family:'Fraunces',Georgia,serif;font-size:17px;line-height:1.6;margin:0;font-weight:500;}
.scene.small{font-size:14px;color:#d4e2dc;}
.privatenote{background:rgba(245,198,100,.08);border-left:3px solid var(--lamplight);border-radius:0 10px 10px 0;padding:14px 16px;}
.notelabel{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--lamplight);margin-bottom:6px;}
.privatenote p{margin:0;line-height:1.6;font-size:15px;color:#f3ecd9;}
.actionbox{display:flex;flex-direction:column;gap:12px;}
.waiting{display:flex;flex-direction:column;gap:10px;color:#a9c6be;font-size:14px;}
.history{margin-top:10px;display:flex;flex-direction:column;gap:12px;}
.histbeat{border-top:1px solid rgba(154,209,195,.15);padding-top:12px;}
.histpriv{font-size:12px;color:#c9b98a;font-style:italic;margin:6px 0 0;line-height:1.5;}
`;
