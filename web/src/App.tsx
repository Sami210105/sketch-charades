import { useState } from "react";
import type { FormEvent } from "react";
import { defaults, useRoom } from "../../game/room";
import type { Settings } from "../../game/room";
import panda from "../../assets/images/panda.png";
import Match from "./Match";
import { avatars } from "./avatars";

type View = "home" | "create" | "join";
const inviteCode = new URLSearchParams(window.location.search);
const initialCode = (inviteCode.get("room") ?? inviteCode.get("code") ?? "").toUpperCase().slice(0, 6);
const validCode = /^[A-Z2-9]{6}$/;

export default function App() {
  const { room, error } = useRoom();
  const [view, setView] = useState<View>(validCode.test(initialCode) ? "join" : "home");

  const inMatch = room?.phase === "drawing" || room?.phase === "results";

  function goHome() {
    if (window.location.search || window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }
    setView("home");
  }

  return (
    <div className={`mx-auto flex w-full max-w-6xl flex-col px-3 sm:px-6 ${inMatch ? "h-dvh overflow-hidden py-2 sm:py-3" : "min-h-dvh py-4 sm:py-7"}`}>
      <header className={`flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#34251e] ${inMatch ? "pb-1.5" : "pb-4"}`}>
        <div className="flex items-center gap-3 text-xl font-black tracking-tight">
          <span aria-hidden="true" className="rounded-lg border-2 border-[#34251e] bg-[#f8c475] px-2 leading-8 shadow-[2px_2px_0_#34251e]">✎</span>
          Sketch Charades
        </div>
        {room && <span className="rounded-lg border border-[#c8ab94] bg-[#fffaf0] px-2.5 py-1.5 font-mono text-xs font-bold sm:text-sm">Room {room.code}</span>}
      </header>
      <main className={`flex min-h-0 flex-1 flex-col ${inMatch ? "pt-2 sm:pt-3" : "justify-center py-8 sm:py-12"}`}>
        {room ? <Match onHome={goHome} /> : view === "home" ? (
          <section className="panel grid items-center gap-4 overflow-hidden p-5 sm:p-10 md:grid-cols-[1.1fr_0.9fr]">
            <div className="order-2 md:order-1">
              <p className="eyebrow mb-3">Private rooms · 2–10 players</p>
              <h1 className="text-5xl font-black leading-[0.95] tracking-[-0.07em] sm:text-7xl">Draw the movie.<br /><span className="text-[#8e2f19]">Guess the title.</span></h1>
              <p className="muted mb-6 mt-4 max-w-md text-base sm:text-lg">Grab your friends, split into teams, and see who can guess the movie before time runs out.</p>
              <div className="flex flex-wrap gap-3">
                <button className="action" onClick={() => setView("create")}>Create Private Room</button>
                <button className="action secondary" onClick={() => setView("join")}>Join Room</button>
              </div>
            </div>
            <div className="order-1 flex justify-center md:order-2">
              <img src={panda} width="360" height="360" alt="Sketch Charades panda mascot"
                className="aspect-square w-44 rounded-full border-2 border-[#34251e] bg-[#f8c475] object-cover shadow-[4px_4px_0_#34251e] sm:w-60 lg:w-80" />
            </div>
          </section>
        ) : <RoomForm key={view} mode={view} onBack={goHome} />}
        {!room && error && <p role="alert" className="mx-auto mt-4 font-bold text-[#8e2f19]">{error}</p>}
      </main>
    </div>
  );
}

function RoomForm({ mode, onBack }: { mode: Exclude<View, "home">; onBack: () => void }) {
  const { enter } = useRoom();
  const creating = mode === "create";
  const [settings, setSettings] = useState<Settings>(defaults);
  const [code, setCode] = useState(initialCode);
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !nickname.trim() || (!creating && !validCode.test(code))) return;
    setBusy(true);
    setError("");
    try {
      await enter({ nickname: nickname.trim(), avatar }, creating ? { settings } : { code });
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function numberField(name: keyof Pick<Settings, "capacity" | "rounds" | "seconds" | "resultSeconds">, label: string, min: number, max: number, step = 1) {
    return (
      <label className="field">
        {label}
        <input type="number" min={min} max={max} step={step} required value={Number.isNaN(settings[name]) ? "" : settings[name] ?? 0}
          onChange={(event) => setSettings({ ...settings, [name]: event.currentTarget.valueAsNumber })} />
      </label>
    );
  }

  return (
    <section className="panel mx-auto w-full max-w-xl p-5 sm:p-8">
      <h1 className="text-3xl font-black tracking-tight">{creating ? "Create a private room" : "Join a room"}</h1>
      <form className="mt-5 space-y-5" onSubmit={submit}>
        {creating ? (
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="eyebrow mb-2">Classic settings</legend>
            <label className="field">
              Movie category
              <select value={settings.domain} onChange={(event) => setSettings({ ...settings, domain: event.target.value })}>
                <option>Bollywood</option><option>Hollywood</option>
              </select>
            </label>
            {numberField("capacity", "Player limit", 2, 10)}
            {numberField("seconds", "Draw time (sec)", 15, 600, 15)}
            {numberField("rounds", "Rounds", 1, 10)}
            {numberField("resultSeconds", "Results timeout (sec)", 0, 60)}
            <p className="muted self-end pb-2 text-xs">Use 0 if the host advances turns manually.</p>
          </fieldset>
        ) : (
          <label className="field">
            Room code
            <input autoComplete="off" autoCapitalize="characters" maxLength={6} required pattern="[A-Z2-9]{6}"
              placeholder="6-character code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />
          </label>
        )}
        <label className="field">
          Nickname
          <input autoComplete="nickname" maxLength={20} required value={nickname}
            onChange={(event) => setNickname(event.target.value)} />
        </label>
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Avatar</legend>
          <div className="flex flex-wrap gap-2">
            {avatars.map((url, index) => (
              <button key={url} type="button" aria-label={`Avatar ${index + 1}`} aria-pressed={avatar === index}
                className="rounded-full border-2 border-transparent p-0.5 aria-pressed:border-[#8e2f19]" onClick={() => setAvatar(index)}>
                <img src={url} alt="" width="40" height="40" className="size-9 rounded-full object-cover sm:size-10" />
              </button>
            ))}
          </div>
        </fieldset>
        {error && <p className="text-sm font-bold text-[#8e2f19]" role="alert">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button className="action" disabled={busy || !nickname.trim() || (!creating && !validCode.test(code))}>
            {busy ? "Connecting…" : creating ? "Create Room" : "Join Room"}
          </button>
          <button className="action secondary" type="button" disabled={busy} onClick={onBack}>Back</button>
        </div>
      </form>
    </section>
  );
}
