import { useRef, useState, useEffect } from "react";
import type { FormEvent } from "react";
import { useRoom } from "../../game/room";
import type { Room, Player, Stroke } from "../../game/room";
import Canvas from "./Canvas";
import { avatars } from "./avatars";

const palette = [
  ["Black", "#000000"], ["Green", "#4ADE80"], ["Yellow", "#FACC15"],
  ["Blue", "#38BDF8"], ["Red", "#EF4444"], ["Orange", "#F97316"],
  ["Pink", "#EC4899"], ["Navy", "#1D4ED8"], ["Brown", "#8B5E3C"],
];

function PlayerName({ player, hostId }: { player: Player; hostId?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <img className="size-8 shrink-0 rounded-full object-cover" src={avatars[player.avatar]} alt="" />
      <span className="break-words [overflow-wrap:anywhere]">{player.nickname}{player.id === hostId && " (Host)"}</span>
    </span>
  );
}

export default function Match({ onHome }: { onHome: () => void }) {
  const { room, error, leave } = useRoom();
  if (!room) return null;
  const leavingAllowed = room.phase === "lobby" || room.phase === "finished";

  return (
    <>
      {room.phase === "lobby" ? <Lobby room={room} /> : room.phase === "finished" ? (
        <div className="panel mx-auto w-full max-w-xl p-5 sm:p-8"><Scores room={room} /></div>
      ) : <Turn room={room} />}
      {error && <p role="alert" className="mx-auto mt-4 max-w-xl text-center font-bold text-[#8e2f19]">{error}</p>}
      {leavingAllowed && (
        <button type="button" className="action secondary mx-auto mt-6" onClick={async () => { if (await leave()) onHome(); }}>
          {room.phase === "finished" ? "Back to Home" : "Leave Room"}
        </button>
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

function Turn({ room }: { room: Room }) {
  const { act, offset } = useRoom();
  const [color, setColor] = useState("#000000");
  const [guess, setGuess] = useState("");
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState<{ turn: number; stroke: Stroke }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const queue = useRef(Promise.resolve());
  const { deadline, turn } = room;

  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [deadline]);
  useEffect(() => { setGuess(""); }, [turn]);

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
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
      <section className="panel mx-auto w-full max-w-2xl p-3 sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <p className="eyebrow">Round {Math.floor(turn / room.players.length) + 1} of {room.settings.rounds}</p>
            <h1 className="text-xl font-black sm:text-2xl">{isDrawer ? "Your turn to draw" : `${drawer?.nickname} is drawing`}</h1>
          </div>
          {drawing && <p role="timer" className="rounded-lg border-2 border-[#34251e] bg-[#f8c475] px-2 py-1 font-mono text-lg font-bold">{clock}</p>}
        </div>
        {(isDrawer || !drawing) && <p className="mb-3 font-bold text-[#8e2f19]">{drawing ? "Draw: " : "Movie: "}{room.prompt}</p>}
        <Canvas key={turn} strokes={[...room.strokes, ...pending.filter((item) => item.turn === turn).map((item) => item.stroke)]}
          color={color} enabled={drawing && isDrawer && remaining > 0} onStroke={append} />
        {drawing && isDrawer && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-1.5" aria-label="Drawing colors">
              {palette.map(([label, value]) => (
                <button key={value} type="button" title={label} aria-label={label} aria-pressed={color === value} onClick={() => setColor(value)}
                  className="size-8 rounded-full border-2 border-[#34251e] aria-pressed:ring-2 aria-pressed:ring-[#8e2f19] aria-pressed:ring-offset-1"
                  style={{ backgroundColor: value }} />
              ))}
            </div>
            <button type="button" className="action secondary" onClick={() => edit("undo")}>Undo</button>
            <button type="button" className="action secondary" onClick={() => edit("clear")}>Clear</button>
          </div>
        )}
        {drawing && !isDrawer && (
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={submit}>
            <input aria-label="Your guess" placeholder="Guess the movie title" value={guess}
              maxLength={80} className="min-w-32 flex-1" onChange={(event) => setGuess(event.target.value)} />
            <button className="action" disabled={!guess.trim() || submitting || !remaining}>Submit Guess</button>
          </form>
        )}
        {drawing && room.guesses.length > 0 && (
          <ul aria-live="polite" className="muted mt-3 space-y-1 break-words text-sm">
            {room.guesses.slice(-3).map(({ playerId, text }, index) =>
              <li key={index}>{room.players.find((player) => player.id === playerId)?.nickname}: {text}</li>)}
          </ul>
        )}
        {!drawing && (
          <div className="mt-4 space-y-3">
            <p role="status" className="font-bold">{winner ? `${winner.nickname} guessed it! +100 guesser · +50 drawer` : "Time’s up."}</p>
            {room.playerId === room.hostId ? (
              <button className="action" onClick={() => void act({ action: "next", turn })}>
                {turn + 1 === room.totalTurns ? "Finish Match" : "Next Turn"}
              </button>
            ) : <p className="muted">Waiting for the host to continue.</p>}
          </div>
        )}
      </section>
      <aside className="panel p-4 sm:p-6"><Scores room={room} /></aside>
    </div>
  );
}

function Scores({ room }: { room: Room }) {
  const final = room.phase === "finished";
  const teams = (["A", "B"] as const).map((team) => ({
    team, score: room.players.reduce((total, player) => total + (player.team === team ? player.score : 0), 0),
  }));
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  const title = final ? "Final Scores" : "Scoreboard";
  return (
    <section aria-label={title}>
      {final ? <h1 className="text-3xl font-black">{title}</h1> : <h2 className="text-xl font-black">{title}</h2>}
      {final && <p className="muted mt-1">{teams[0].score === teams[1].score ? "Both teams tied" : `Team ${teams[0].score > teams[1].score ? "A" : "B"} wins!`}</p>}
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
