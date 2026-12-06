const http = require("node:http");
const { WebSocketServer, WebSocket } = require("ws");
const { randomBytes, randomInt } = require("node:crypto");

const prompts = {
  Hollywood: ["Home Alone", "Toy Story", "Finding Nemo", "Jurassic Park", "The Lion King", "Titanic", "Frozen", "Cars", "Up", "Jaws"],
  Bollywood: ["Sholay", "3 Idiots", "Lagaan", "Dangal", "Queen", "Rockstar", "Barfi", "Swades", "Don", "Chak De India"],
};
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const colors = ["#000000", "#4ADE80", "#FACC15", "#38BDF8", "#EF4444", "#F97316", "#EC4899", "#1D4ED8", "#8B5E3C"];
const rooms = new Map();
const maxIdleMs = 2 * 60 * 60 * 1000;
const normalize = (value) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const check = (condition, message) => { if (!condition) throw new Error(message); };

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function startTurn(room) {
  room.phase = "drawing";
  room.prompt = room.deck[room.turn % room.deck.length];
  room.strokes = [];
  room.guesses = [];
  room.hints = {};
  room.winner = null;
  room.rewards = null;
  room.closeBonuses = new Map();
  room.deadline = Date.now() + room.settings.seconds * 1000;
  scheduleDeadline(room);
}

function activePlayers(room) {
  return room.players.filter((player) => !player.left);
}

function drawerId(room) {
  return room.order[room.turn % room.order.length] ?? null;
}

function advanceTurn(room) {
  clearTimeout(room.turnTimer);
  const total = room.order.length * room.settings.rounds;
  const active = new Set(activePlayers(room).map((player) => player.id));
  let next = room.turn + 1;
  while (next < total && !active.has(room.order[next % room.order.length])) next++;
  if (active.size < 2 || next >= total) {
    room.phase = "finished";
    room.deadline = null;
  } else {
    room.turn = next;
    startTurn(room);
  }
}

function finishTurn(room) {
  clearTimeout(room.turnTimer);
  room.phase = "results";
  const seconds = room.settings.resultSeconds;
  room.deadline = seconds ? Date.now() + seconds * 1000 : null;
  if (seconds) scheduleDeadline(room);
  room.revision++;
}

function scheduleDeadline(room) {
  room.turnTimer = setTimeout(() => {
    if (Date.now() < room.deadline) scheduleDeadline(room);
    else expireTurn(room);
  }, Math.max(1, room.deadline - Date.now())).unref();
}

function expireTurn(room) {
  if (room.deadline === null || Date.now() < room.deadline) return;
  if (room.phase === "drawing") {
    finishTurn(room);
    publish(room);
  } else if (room.phase === "results") {
    advanceTurn(room);
    room.revision++;
    publish(room, room.phase === "drawing" ? { kind: "reset" } : undefined);
  }
}

function nearGuessPoints(guess, answer) {
  if (guess.length < 2) return 0;
  const limit = answer.length >= 8 ? 2 : 1;
  if (Math.abs(guess.length - answer.length) > limit) return 0;
  const distance = Array.from({ length: guess.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= answer.length; j++) distance[0][j] = j;
  for (let i = 1; i <= guess.length; i++) {
    for (let j = 1; j <= answer.length; j++) {
      distance[i][j] = Math.min(
        distance[i - 1][j] + 1, distance[i][j - 1] + 1,
        distance[i - 1][j - 1] + Number(guess[i - 1] !== answer[j - 1]),
      );
      if (i > 1 && j > 1 && guess[i - 1] === answer[j - 2] && guess[i - 2] === answer[j - 1]) {
        distance[i][j] = Math.min(distance[i][j], distance[i - 2][j - 2] + 1);
      }
    }
  }
  const edits = distance[guess.length][answer.length];
  return edits <= limit ? 15 - edits * 5 : 0;
}

function send(socket, message) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 512 * 1024) {
    socket.terminate();
    return;
  }
  socket.send(JSON.stringify(message));
}

function publish(room, canvas) {
  for (const [socket, player] of room.listeners) {
    if (canvas && canvas.kind !== "reset") {
      send(socket, { type: "update", revision: room.revision, canvas });
    } else {
      const { strokes, ...state } = snapshot(room, player);
      send(socket, { type: "update", revision: room.revision, state, ...(canvas && { canvas }) });
    }
  }
}

function snapshot(room, player) {
  const drawer = drawerId(room);
  return {
    code: room.code, revision: room.revision, phase: room.phase, settings: room.settings,
    hostId: activePlayers(room)[0]?.id ?? null, playerId: player.id,
    players: room.players.map(({ id, nickname, avatar, team, score, left }) => ({ id, nickname, avatar, team, score, left })),
    turn: room.turn, totalTurns: room.order.length * room.settings.rounds, drawerId: drawer,
    prompt: room.phase !== "drawing" || drawer === player.id ? room.prompt : null,
    deadline: room.deadline, serverTime: Date.now(), strokes: room.strokes, guesses: room.guesses,
    winner: room.winner, rewards: room.rewards, closeGuess: room.hints[player.id] ?? null,
  };
}

function addPlayer(room, profile) {
  const nickname = typeof profile?.nickname === "string" ? profile.nickname.trim() : "";
  check(nickname.length >= 1 && nickname.length <= 20, "Enter a nickname of 1–20 characters.");
  check(Number.isInteger(profile.avatar) && profile.avatar >= 0 && profile.avatar < 6, "Choose a valid avatar.");
  check(!room.players.some((player) => player.nickname.toLowerCase() === nickname.toLowerCase()), "That nickname is already taken.");
  const player = {
    id: randomBytes(9).toString("hex"), token: randomBytes(24).toString("hex"),
    nickname, avatar: profile.avatar, team: null, score: 0,
  };
  room.players.push(player);
  room.revision++;
  return player;
}

function createRoom(settings, profile) {
  check(settings && Object.hasOwn(prompts, settings.domain), "Choose a movie category.");
  check(Number.isInteger(settings.capacity) && settings.capacity >= 2 && settings.capacity <= 10, "Choose 2–10 players.");
  check(Number.isInteger(settings.seconds) && settings.seconds >= 15 && settings.seconds <= 600, "Choose 15–600 seconds.");
  check(Number.isInteger(settings.rounds) && settings.rounds >= 1 && settings.rounds <= 10, "Choose 1–10 rounds.");
  const resultSeconds = settings.resultSeconds ?? 0;
  check(Number.isInteger(resultSeconds) && resultSeconds >= 0 && resultSeconds <= 60, "Choose a results timeout from 0–60 seconds.");
  let code;
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
  } while (rooms.has(code));
  const room = {
    code, settings: { domain: settings.domain, capacity: settings.capacity, seconds: settings.seconds, rounds: settings.rounds, resultSeconds },
    players: [], phase: "lobby", order: [], turn: 0, deadline: null, prompt: null,
    strokes: [], guesses: [], hints: {}, winner: null, rewards: null, revision: 0, lastSeen: Date.now(), listeners: new Map(),
  };
  const player = addPlayer(room, profile);
  rooms.set(code, room);
  return { token: player.token, room: snapshot(room, player) };
}

function applyAction(room, player, data) {
  const host = activePlayers(room)[0] === player;
  const drawer = room.players.find((member) => member.id === room.order[room.turn % room.order.length]);
  if (data.action === "sync") return;
  if (data.action === "team") {
    check(room.phase === "lobby" && ["A", "B"].includes(data.team), "Team selection is closed.");
    player.team = data.team;
  } else if (data.action === "shuffle") {
    check(host && room.phase === "lobby", "Only the host can shuffle the lobby.");
    shuffled(room.players).forEach((member, index) => { member.team = index % 2 === 0 ? "A" : "B"; });
  } else if (data.action === "start") {
    check(host && room.phase === "lobby", "Only the host can start the match.");
    check(room.players.length >= 2 && room.players.every((member) => member.team), "At least two players must pick teams.");
    const teams = ["A", "B"].map((team) => room.players.filter((member) => member.team === team));
    check(teams.every((team) => team.length > 0), "Both teams need a player.");
    room.order = [];
    for (let index = 0; index < Math.max(...teams.map((team) => team.length)); index++) {
      for (const team of teams) if (team[index]) room.order.push(team[index].id);
    }
    room.deck = shuffled(prompts[room.settings.domain]);
    startTurn(room);
  } else if (data.action === "next") {
    check(host && room.phase === "results" && data.turn === room.turn, "Only the host can advance the current result.");
    advanceTurn(room);
  } else {
    check(room.phase === "drawing" && data.turn === room.turn, "That turn has ended.");
    if (["stroke", "undo", "clear"].includes(data.action)) {
      check(drawer === player, "Only the drawer can edit the sketch.");
      if (data.action === "stroke") {
        const { color, points } = data.stroke ?? {};
        check(colors.includes(color) && Array.isArray(points) && points.length >= 1 && points.length <= 200 &&
          points.every((point) => point && [point.x, point.y].every((n) => typeof n === "number" && n >= 0 && n <= 1)), "Invalid stroke.");
        check(room.strokes.length < 200, "Canvas full. Undo or clear to keep drawing.");
        room.strokes.push({ color, points: points.map(({ x, y }) => ({ x, y })) });
      } else if (data.action === "undo") room.strokes.pop();
      else room.strokes = [];
    } else if (data.action === "guess") {
      check(drawer !== player, "Only players who are guessing can submit an answer.");
      const guess = typeof data.guess === "string" ? data.guess.trim() : "";
      check(guess.length > 0 && guess.length <= 80, "Enter a guess of 1–80 characters.");
      const answer = normalize(room.prompt);
      const attempt = normalize(guess);
      room.hints[player.id] = null;
      if (attempt === answer) {
        const fraction = Math.min(1, Math.max(0, (room.deadline - Date.now()) / (room.settings.seconds * 1000)));
        const guesser = 40 + Math.floor(fraction * 40);
        const artist = Math.floor(guesser / 2);
        player.score += guesser;
        drawer.score += artist;
        room.winner = player.id;
        room.rewards = { guesser, drawer: artist };
        return finishTurn(room);
      } else {
        const nearPoints = nearGuessPoints(attempt, answer);
        if (nearPoints) {
          const previous = room.closeBonuses.get(player.id) ?? 0;
          const earned = Math.max(0, nearPoints - previous);
          if (earned) {
            player.score += earned;
            room.closeBonuses.set(player.id, nearPoints);
          }
          room.hints[player.id] = earned ? `Close guess! +${earned} points` : "Close guess!";
        }
        room.guesses.push({ id: room.revision + 1, playerId: player.id, text: guess });
        if (room.guesses.length > 20) room.guesses.shift();
      }
    } else throw new Error("Unknown action.");
  }
  room.revision++;
}

function dispatch(data, live = false) {
  if (data.action === "create") return createRoom(data.settings, data.profile);
  const room = rooms.get(typeof data.code === "string" ? data.code.trim().toUpperCase() : "");
  check(room, "Room code not found.");
  if (data.action === "join") {
    check(room.phase === "lobby", "This match has already started.");
    check(room.players.length < room.settings.capacity, "This room is full.");
    const player = addPlayer(room, data.profile);
    room.lastSeen = Date.now();
    publish(room);
    return { token: player.token, room: snapshot(room, player) };
  }
  const player = room.players.find((member) => !member.left && member.token === data.token);
  check(player, "Your room session has expired. Join again.");
  room.lastSeen = Date.now();
  expireTurn(room);
  if (data.action === "leave") {
    if (room.phase === "lobby") room.players = room.players.filter((member) => member !== player);
    else player.left = true;

    const shouldAdvance = room.phase === "drawing" &&
      (drawerId(room) === player.id || activePlayers(room).length < 2);
    if (shouldAdvance || (room.phase === "results" && activePlayers(room).length < 2)) advanceTurn(room);
    if (!activePlayers(room).length) rooms.delete(room.code);
    room.revision++;
    for (const [socket, member] of room.listeners) {
      if (member === player) {
        room.listeners.delete(socket);
        socket.close(1000, "Player left the room");
      }
    }
    publish(room, shouldAdvance && room.phase === "drawing" ? { kind: "reset" } : undefined);
    return {};
  }
  if (data.action === "sync" && data.since === room.revision) return {};
  const previousRevision = room.revision;
  applyAction(room, player, data);
  if (room.revision !== previousRevision) {
    let canvas;
    if (data.action === "stroke") canvas = { kind: "append", stroke: room.strokes.at(-1) };
    if (data.action === "undo") canvas = { kind: "undo" };
    if (data.action === "clear") canvas = { kind: "clear" };
    if (["start", "next"].includes(data.action) && room.phase === "drawing") canvas = { kind: "reset" };
    publish(room, canvas);
  }
  return live ? {} : { room: snapshot(room, player) };
}

const serveWeb = process.argv.includes("--web")
  ? require("./web.cjs")(require("node:path").join(__dirname, "../dist/web"))
  : null;

const server = http.createServer(async (req, res) => {
  if (serveWeb?.(req, res)) return;
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS" && req.url === "/room") return res.writeHead(204).end();
  if (req.method !== "POST" || req.url !== "/room") return res.writeHead(404).end();
  res.setHeader("Content-Type", "application/json");
  try {
    req.setEncoding("utf8");
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      check(body.length <= 32768, "Request is too large.");
    }
    res.end(JSON.stringify(dispatch(JSON.parse(body))));
  } catch (error) {
    res.writeHead(400).end(JSON.stringify({ error: error.message }));
  }
});

const sockets = new WebSocketServer({ server, path: "/live", maxPayload: 32768 });
sockets.on("connection", (socket) => {
  let room;
  let player;
  socket.alive = true;
  socket.on("pong", () => { socket.alive = true; });
  const subscribeTimeout = setTimeout(() => socket.close(4001, "Room session required"), 5000).unref();

  socket.on("message", (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
      if (message?.type === "subscribe" && !player) {
        room = rooms.get(message.code);
        player = room?.players.find((member) => !member.left && member.token === message.token);
        if (!player) {
          send(socket, { type: "session-ended", error: "Your room session has expired. Join again." });
          socket.close(4001, "Room session expired");
          return;
        }
        clearTimeout(subscribeTimeout);
        expireTurn(room);
        room.listeners.set(socket, player);
        send(socket, { type: "snapshot", room: snapshot(room, player) });
        return;
      }
      check(player && message?.type === "action" && Number.isSafeInteger(message.id), "Invalid room message.");
      const { action } = message.data ?? {};
      check(!["create", "join", "leave", "sync"].includes(action), "Invalid room action.");
      dispatch({ ...message.data, code: room.code, token: player.token }, true);
      send(socket, { type: "reply", id: message.id });
    } catch (error) {
      if (Number.isSafeInteger(message?.id)) send(socket, { type: "reply", id: message.id, error: error.message });
      else socket.close(1008, "Invalid room message");
    }
  });

  socket.on("error", () => socket.terminate());
  socket.on("close", () => {
    clearTimeout(subscribeTimeout);
    if (room?.listeners.delete(socket)) room.lastSeen = Date.now();
  });
});

const heartbeat = setInterval(() => {
  for (const socket of sockets.clients) {
    if (!socket.alive) socket.terminate();
    else {
      socket.alive = false;
      socket.ping();
    }
  }
}, 30000).unref();
server.on("close", () => clearInterval(heartbeat));

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (!room.listeners.size && now - room.lastSeen > maxIdleMs) rooms.delete(code);
  }
}, 60000).unref();

if (require.main === module) {
  const port = Number(process.env.PORT ?? 3001);
  server.listen(port, "0.0.0.0", () => console.log("Sketch Charades room server listening on port " + port));
}

module.exports = server;
