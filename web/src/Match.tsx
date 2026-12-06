import { useRef, useState, useEffect } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRoom } from "../../game/room";
import type { Room, Player, Stroke } from "../../game/room";
import Canvas from "./Canvas";
import { avatars } from "./avatars";

const palette = [
  ["Black", "#000000"], ["Green", "#4ADE80"], ["Yellow", "#FACC15"],
  ["Blue", "#38BDF8"], ["Red", "#EF4444"], ["Orange", "#F97316"],
  ["Pink", "#EC4899"], ["Navy", "#1D4ED8"], ["Brown", "#8B5E3C"],
];

function PlayerName({ player, hostId }: { player: Player; hostId?: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <img className="size-8 shrink-0 rounded-full object-cover" src={avatars[player.avatar]} alt="" />
      <span className="break-words font-extrabold [overflow-wrap:anywhere]">{player.nickname}{player.id === hostId && " (Host)"}</span>
    </span>
  );
}

export default function Match({ onHome }: { onHome: () => void }) {
  const { room, error, leave } = useRoom();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (!room) return null;

  async function goHome() {
    setLeaving(true);
    if (await leave()) onHome();
    else setLeaving(false);
  }

  const inMatch = room.phase === "drawing" || room.phase === "results";
  const leaveControl = inMatch ? (
    <button className="action secondary shrink-0" onClick={() => setConfirmLeave(true)}>Quit</button>
  ) : (
    <button className="action secondary mx-auto mt-6" disabled={leaving} onClick={goHome}>
      {room.phase === "finished" ? "Back to Home" : "Leave Room"}
    </button>
  );

  return (
    <>
      {room.phase === "lobby" ? <Lobby room={room} /> : room.phase === "finished" ? (
        <Winner room={room} />
      ) : <Turn room={room} error={error} leaveControl={leaveControl} />}
      {!inMatch && error && <p role="alert" className="mx-auto mt-4 text-center font-bold text-[#8e2f19]">{error}</p>}
      {!inMatch && leaveControl}
      {confirmLeave && inMatch && (
        <div className="fixed inset-0 z-10 grid place-items-center bg-black/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="quit-title" className="panel w-full max-w-sm p-5">
            <h2 id="quit-title" className="text-xl font-black">Leave this match?</h2>
            <p className="muted mt-2">You’ll go back to the home screen.</p>
            <div className="mt-4 flex gap-2">
              <button className="action" disabled={leaving} onClick={goHome}>Leave Match</button>
              <button className="action secondary" disabled={leaving} autoFocus onClick={() => setConfirmLeave(false)}>Keep Playing</button>
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-[#8e2f19]">{error}</p>}
          </section>
        </div>
      )}
    </>
  );
}

function Lobby({ room }: { room: Room }) {
  const { act } = useRoom();
  const [invite, setInvite] = useState("");
  const { code, settings, players, hostId, playerId } = room;
  const current = players.find((player) => player.id === playerId);
  const ready = players.every((player) => player.team) && ["A", "B"].every((team) => players.some((player) => player.team === team));
  const unassigned = players.filter((player) => !player.team);

  async function share() {
    const url = new URL("/", window.location.origin);
    url.searchParams.set("room", code);
    try {
      await navigator.clipboard.writeText(url.href);
      setInvite("Invite link copied.");
    } catch {
      setInvite(url.href);
    }
  }

  return (
    <section className="panel mx-auto w-full max-w-2xl p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">Classic lobby</p>
          <h1 className="text-3xl font-black tracking-tight">Room <span className="font-mono">{code}</span></h1>
          <p className="muted mt-2">{players.length}/{settings.capacity} players · {settings.domain}</p>
          <p className="muted">{settings.rounds} {settings.rounds === 1 ? "round" : "rounds"} · {settings.seconds}s per turn</p>
        </div>
        <button className="action secondary" onClick={share}>Share Invite</button>
      </div>
      {invite && <p role="status" className="mt-3 break-all text-sm font-bold">{invite}</p>}
      {unassigned.length > 0 && <p className="muted mt-5 text-sm">Picking teams: {unassigned.map((player) => player.nickname).join(", ")}</p>}
      <div className="mt-5 grid grid-cols-2 gap-3">
        {(["A", "B"] as const).map((team) => (
          <section key={team} className="min-w-0 rounded-2xl border-2 border-[#c8ab94] bg-[#f7f2e8] p-3 sm:p-4">
            <h2 className="mb-3 text-xl font-black">Team {team}</h2>
            <ul className="mb-3 space-y-2 text-sm">
              {players.filter((player) => player.team === team).map((player) =>
                <li key={player.id}><PlayerName player={player} hostId={hostId} /></li>)}
            </ul>
            <button className="action secondary w-full" aria-pressed={current?.team === team}
              aria-label={`Join Team ${team}`} disabled={current?.team === team} onClick={() => void act({ action: "team", team })}>
              {current?.team === team ? "Your team" : `Join Team ${team}`}
            </button>
          </section>
        ))}
      </div>
      <div className="mt-6">
        {hostId === playerId ? (
          <>
            <div className="flex flex-wrap gap-3">
              <button className="action" disabled={!ready} onClick={() => void act({ action: "start" })}>Start Game</button>
              <button className="action secondary" disabled={players.length < 2}
                onClick={() => void act({ action: "shuffle" })}>Shuffle Teams</button>
            </div>
            {!ready && <p className="muted mt-3 text-sm">Everyone must pick a team. Both teams need a player.</p>}
          </>
        ) : <p className="muted">Waiting for the host to start.</p>}
      </div>
    </section>
  );
}

function Turn({ room, error, leaveControl }: { room: Room; error: string; leaveControl: ReactNode }) {
  const { act, offset } = useRoom();
  const [color, setColor] = useState("#000000");
  const [guess, setGuess] = useState("");
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState<{ turn: number; stroke: Stroke }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const queue = useRef(Promise.resolve());
  const chat = useRef<HTMLDivElement>(null);
  const { deadline, turn } = room;

  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [deadline]);
  useEffect(() => { setGuess(""); }, [turn]);
  useEffect(() => { if (chat.current) chat.current.scrollTop = chat.current.scrollHeight; }, [room.guesses.at(-1)?.id, turn]);

  const drawing = room.phase === "drawing";
  const isDrawer = room.playerId === room.drawerId;
  const drawer = room.players.find((player) => player.id === room.drawerId);
  const winner = room.players.find((player) => player.id === room.winner);
  const remaining = deadline ? Math.max(0, Math.ceil((deadline - now - offset) / 1000)) : 0;
  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;

  function append(stroke: Stroke) {
    const item = { turn, stroke };
    setPending((entries) => [...entries, item]);
    queue.current = queue.current.then(async () => {
      await act({ action: "stroke", turn, stroke });
      setPending((entries) => entries.filter((entry) => entry !== item));
    });
  }

  function edit(action: "undo" | "clear") {
    queue.current = queue.current.then(async () => { await act({ action, turn }); });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!guess.trim() || submitting || !remaining) return;
    const submitted = guess;
    setSubmitting(true);
    try {
      if (await act({ action: "guess", turn, guess: submitted })) {
        setGuess((value) => value === submitted ? "" : value);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="match-scene">
      <header className="match-header">
        <div className="min-w-0">
          <p className="eyebrow">Round {Math.floor(turn / room.players.length) + 1} of {room.settings.rounds}</p>
          <p className="truncate text-sm font-bold sm:text-base">
            {drawing ? isDrawer ? `Draw: ${room.prompt}` : `${drawer?.nickname} is drawing` : `Movie: ${room.prompt}`}
          </p>
        </div>
        <p role="timer" aria-label={drawing ? "Draw time remaining" : "Results time remaining"}
          className="shrink-0 rounded-lg border-2 border-[#34251e] bg-[#f8c475] px-2 py-1 font-mono text-base font-bold sm:text-lg">
          {deadline ? clock : "Paused"}
        </p>
        {leaveControl}
      </header>
      {error && <p role="alert" className="shrink-0 text-sm font-bold text-[#8e2f19]">{error}</p>}
      <div className="match-columns">
        <section className="panel match-board" aria-label="Sketch">
          <div className="match-canvas">
            <Canvas key={turn} strokes={[...room.strokes, ...pending.filter((item) => item.turn === turn).map((item) => item.stroke)]}
              color={color} enabled={drawing && isDrawer && remaining > 0} onStroke={append} />
          </div>
          {drawing && isDrawer && (
            <div className="match-tools" aria-label="Drawing tools">
              {palette.map(([label, value]) => (
                <button key={value} type="button" title={label} aria-label={label} aria-pressed={color === value} onClick={() => setColor(value)}
                  className="size-7 shrink-0 rounded-full border-2 border-[#34251e] aria-pressed:ring-2 aria-pressed:ring-[#8e2f19] aria-pressed:ring-offset-1"
                  style={{ backgroundColor: value }} />
              ))}
              <button type="button" className="action secondary shrink-0" onClick={() => edit("undo")}>Undo</button>
              <button type="button" className="action secondary shrink-0" onClick={() => edit("clear")}>Clear</button>
            </div>
          )}
        </section>
        <aside className="panel match-sidebar" aria-label="Chat and scores">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <h2 className="text-base font-black sm:text-xl">Chat &amp; guesses</h2>
            <div className="flex gap-2 text-xs font-bold sm:text-sm" aria-label="Team scores">
              {teamTotals(room).map(({ team, score }) => <span key={team}> {team} · {score} pts</span>)}
            </div>
          </div>
          <ul className="match-players" aria-label="Players">
            {room.players.map((player) => (
              <li key={player.id} className={`flex shrink-0 items-center gap-2 rounded-full border px-2 py-0.5 text-xs font-bold ${player.id === room.drawerId ? "border-[#8e2f19] bg-[#f8c475]" : "border-[#c8ab94] bg-[#f7f2e8]"} ${player.left ? "opacity-60" : ""}`}>
                <PlayerName player={player} /><span>{player.score}</span>
              </li>
            ))}
          </ul>
          <div ref={chat} className="match-chat" role="log" aria-label="Guess history" tabIndex={0}>
            {room.guesses.length === 0 && <p className="muted text-sm">Guesses will appear here.</p>}
            {room.guesses.map(({ id, playerId, text }) => (
              <p key={id} className="break-words text-sm">
                <strong className="text-[#8e2f19]">{room.players.find((player) => player.id === playerId)?.nickname}</strong>: {text}
              </p>
            ))}
          </div>
          {drawing && room.closeGuess && <p role="status" className="shrink-0 text-sm font-bold text-[#8e2f19]">{room.closeGuess}</p>}
          {drawing && !isDrawer && (
            <form className="flex shrink-0 gap-2" onSubmit={submit}>
              <input aria-label="Your guess" placeholder="Guess the movie title" value={guess}
                maxLength={80} className="min-w-0 flex-1" onChange={(event) => setGuess(event.target.value)} />
              <button className="action shrink-0" disabled={!guess.trim() || submitting || !remaining}>Submit Guess</button>
            </form>
          )}
          {!drawing && (
            <div className="shrink-0 rounded-xl bg-[#f7f2e8] p-2">
              <p role="status" className="text-sm font-bold">
                {winner ? <><strong className="text-[#8e2f19]">{winner.nickname}</strong> guessed it! +{room.rewards?.guesser} guesser · +{room.rewards?.drawer} drawer</> : "Time’s up."}
              </p>
              {room.playerId === room.hostId ? (
                <button className="action mt-1" onClick={() => void act({ action: "next", turn })}>
                  {turn + 1 === room.totalTurns ? "Finish Match" : "Next Turn"}
                </button>
              ) : <p className="muted text-sm">{deadline ? "Next turn starts automatically." : "Waiting for the host to continue."}</p>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function teamTotals(room: Room) {
  return (["A", "B"] as const).map((team) => ({
    team, score: room.players.reduce((total, player) => total + (player.team === team ? player.score : 0), 0),
  }));
}

function Winner({ room }: { room: Room }) {
  const [a, b] = teamTotals(room);
  const team = a.score === b.score ? null : a.score > b.score ? a : b;
  const leaders = [...room.players].sort((left, right) => right.score - left.score)
    .filter((player, _, ranked) => player.score > 0 && player.score === ranked[0].score);
  return (
    <section className="panel mx-auto w-full max-w-xl p-6 sm:p-10">
      <div className="mb-6 text-center">
        <p className="eyebrow">Match complete</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">{team ? `Team ${team.team} wins!` : "Both teams tied"}</h1>
        {leaders.length > 0 && <p className="muted mt-2">Top scorer{leaders.length > 1 ? "s" : ""}: <strong>{leaders.map((player) => player.nickname).join(", ")}</strong></p>}
      </div>
      <Scores room={room} />
    </section>
  );
}

function Scores({ room }: { room: Room }) {
  const teams = teamTotals(room);
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  const title = "Final Scores";
  return (
    <section aria-label={title}>
      <h2 className="text-xl font-black">{title}</h2>
      <div className="my-4 grid grid-cols-2 gap-2">
        {teams.map(({ team, score }) => (
          <p key={team} className="rounded-xl border border-[#c8ab94] bg-[#f7f2e8] px-2 py-2 text-center text-sm font-bold">
            Team {team} · {score} pts
          </p>
        ))}
      </div>
      <ol className="space-y-2">
        {sorted.map((player) => (
          <li key={player.id} className="flex justify-between gap-2 text-sm">
            <PlayerName player={player} /><span className="shrink-0 self-center font-bold">{player.score} pts</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
