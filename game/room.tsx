import { connectRoom, updateRoom } from "./live";
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

export type Settings = { domain: string; capacity: number; seconds: number; rounds: number; resultSeconds?: number };
export type Point = { x: number; y: number };
export type Stroke = { color: string; points: Point[] };
export type Player = { id: string; nickname: string; avatar: number; team: "A" | "B" | null; score: number; left?: boolean };
export type Room = {
  code: string; revision: number; phase: "lobby" | "drawing" | "results" | "finished";
  settings: Settings; hostId: string | null; playerId: string; players: Player[];
  turn: number; totalTurns: number; drawerId: string | null; prompt: string | null;
  deadline: number | null; serverTime: number; strokes: Stroke[];
  guesses: { id: number; playerId: string; text: string }[]; winner: string | null; closeGuess?: string | null; rewards?: { guesser: number; drawer: number } | null;
};
type Request = { action: string; [key: string]: unknown };
type Session = { code: string; token: string };
type Reply = { room?: Room; token?: string; error?: string };

export const defaults: Settings = { domain: "Bollywood", capacity: 8, seconds: 60, rounds: 3, resultSeconds: 0 };
async function request(endpoint: string, data: Request): Promise<Reply> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    let response: Response;
    try {
      response = await fetch(`${endpoint.replace(/\/$/, "")}/room`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data), signal: controller.signal,
      });
    } catch {
      throw new Error("Can’t reach the room server. Check your connection and try again.");
    }
    const reply: Reply = await response.json();
    if (!response.ok) throw new Error(reply.error ?? "Room request failed.");
    return reply;
  } finally {
    clearTimeout(timeout);
  }
}

type RoomContextValue = {
  room: Room | null;
  error: string;
  offset: number;
  enter: (profile: { nickname: string; avatar: number }, destination: { settings: Settings } | { code: string }) => Promise<void>;
  act: (action: Request) => Promise<boolean>;
  leave: () => Promise<boolean>;
};
const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ children, endpoint }: { children: ReactNode; endpoint: string }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState("");
  const [offset, setOffset] = useState(0);
  const session = useRef<Session | null>(null);
  const latest = useRef<Room | null>(null);
  const live = useRef<ReturnType<typeof connectRoom> | null>(null);

  const apply = useCallback((next: Room) => {
    if (latest.current && next.revision < latest.current.revision) return;
    if (latest.current?.serverTime !== next.serverTime) {
      setOffset(next.serverTime - Date.now());
    }
    latest.current = next;
    setRoom(next);
  }, []);

  const leave = useCallback(async () => {
    const current = session.current;
    if (!current) return true;
    try {
      await request(endpoint, { action: "leave", ...current });
    } catch (failure) {
      setError((failure as Error).message);
      return false;
    }
    session.current = null;
    latest.current = null;
    setRoom(null);
    setError("");
    return true;
  }, [endpoint]);

  const enter: RoomContextValue["enter"] = async (profile, destination) => {
    const reply = await request(endpoint, { action: "settings" in destination ? "create" : "join", profile, ...destination });
    if (!reply.token || !reply.room) throw new Error("The server did not return a player session.");
    session.current = { code: reply.room.code, token: reply.token };
    setError("");
    latest.current = null;
    apply(reply.room);
  };

  const act = useCallback(async (data: Request) => {
    const current = session.current;
    if (!current) return false;
    try {
      const connection = live.current;
      if (connection?.ready) {
        await connection.send(data);
      } else {
        const reply = await request(endpoint, { ...data, ...current });
        if (session.current !== current) return false;
        if (reply.room) apply(reply.room);
      }
      if (session.current !== current) return false;
      setError("");
      return true;
    } catch (failure) {
      if (session.current === current) setError((failure as Error).message);
      return false;
    }
  }, [apply, endpoint]);

  const code = room?.code;
  useEffect(() => {
    if (!code) return;
    const current = session.current;
    if (!current) return;
    let retry: ReturnType<typeof setTimeout>;
    let active = true;
    let expired = false;
    let delay = 500;

    const connect = () => {
      live.current = connectRoom(endpoint, current, {
        snapshot(next) {
          if (!active || session.current !== current) return;
          apply(next);
          setError("");
          delay = 500;
        },
        update(message) {
          if (!active || session.current !== current) return false;
          const previous = latest.current;
          const next = previous && updateRoom(previous, message);
          if (!next) return false;
          if (next !== previous) apply(next);
          return true;
        },
        disconnected() {
          if (!active || expired || session.current !== current) return;
          setError("Connection interrupted. Reconnecting…");
          retry = setTimeout(connect, delay);
          delay = Math.min(delay * 2, 8000);
        },
        expired(message) {
          if (!active || session.current !== current) return;
          expired = true;
          session.current = null;
          latest.current = null;
          setRoom(null);
          setError(message);
        },
      });
    };

    connect();
    return () => {
      active = false;
      clearTimeout(retry);
      live.current?.close();
      live.current = null;
    };
  }, [apply, code, endpoint]);

  return <RoomContext.Provider value={{ room, error, offset, enter, act, leave }}>{children}</RoomContext.Provider>;
}

export function useRoom() {
  const value = useContext(RoomContext);
  if (!value) throw new Error("RoomProvider is missing.");
  return value;
}
