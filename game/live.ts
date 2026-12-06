import type { Room, Stroke } from "./room";

type CanvasChange = { kind: "append"; stroke: Stroke } | { kind: "undo" | "clear" | "reset" };
type Update = { type: "update"; revision: number; state?: Omit<Room, "strokes">; canvas?: CanvasChange };
type Message =
  | { type: "snapshot"; room: Room }
  | Update
  | { type: "reply"; id: number; error?: string }
  | { type: "session-ended"; error: string };
type Pending = { resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };

export function updateRoom(room: Room, update: Update): Room | null {
  if (update.revision <= room.revision) return room;
  if (update.revision !== room.revision + 1) return null;

  let strokes = room.strokes;
  switch (update.canvas?.kind) {
    case "append": strokes = [...strokes, update.canvas.stroke]; break;
    case "undo": strokes = strokes.slice(0, -1); break;
    case "clear":
    case "reset": strokes = []; break;
  }
  return { ...room, ...update.state, revision: update.revision, strokes };
}

export function connectRoom(endpoint: string, session: { code: string; token: string }, handlers: {
  snapshot: (room: Room) => void;
  update: (message: Update) => boolean;
  disconnected: () => void;
  expired: (error: string) => void;
}) {
  const url = (endpoint || globalThis.location.origin).replace(/^http/, "ws").replace(/\/$/, "");
  const socket = new WebSocket(`${url}/live`);
  const pending = new Map<number, Pending>();
  let ready = false;
  let nextId = 0;
  const timeout = setTimeout(() => socket.close(), 8000);

  function settle(id: number, error?: string) {
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    clearTimeout(request.timer);
    if (error) request.reject(new Error(error));
    else request.resolve();
  }

  socket.onopen = () => socket.send(JSON.stringify({ type: "subscribe", ...session }));
  socket.onmessage = ({ data }) => {
    let message: Message;
    try {
      message = JSON.parse(data);
    } catch {
      socket.close();
      return;
    }
    switch (message.type) {
      case "snapshot":
        clearTimeout(timeout);
        ready = true;
        handlers.snapshot(message.room);
        break;
      case "update":
        if (!handlers.update(message)) socket.close();
        break;
      case "reply":
        settle(message.id, message.error);
        break;
      case "session-ended":
        handlers.expired(message.error);
        break;
    }
  };
  socket.onerror = () => socket.close();
  socket.onclose = () => {
    ready = false;
    clearTimeout(timeout);
    for (const id of pending.keys()) settle(id, "The live connection closed. Try again.");
    handlers.disconnected();
  };

  return {
    get ready() { return ready && socket.readyState === WebSocket.OPEN; },
    close: () => socket.close(),
    send(data: { action: string; [key: string]: unknown }) {
      return new Promise<void>((resolve, reject) => {
        const id = ++nextId;
        const timer = setTimeout(() => settle(id, "The room server did not reply. Check the room before retrying."), 5000);
        pending.set(id, { resolve, reject, timer });
        try {
          socket.send(JSON.stringify({ type: "action", id, data }));
        } catch {
          settle(id, "The live connection closed. Try again.");
        }
      });
    },
  };
}
