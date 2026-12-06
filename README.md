# Sketch Charades

Play a private Classic match with 2–10 people. The standalone web app uses React and Tailwind CSS. The Expo client supports Android, iOS and Expo web. All clients can use the same room server.

## Run locally

Install dependencies with Node.js 20.19 or newer.

```sh
npm ci
npm run server
```

In another terminal, launch a client.

| Client | Command |
| --- | --- |
| React web | `npm run web` |
| Expo Go | `npm start` |
| Expo web | `npm run web:expo` |

Open the URL printed by Vite for React web, or scan the Expo QR code for Expo Go. Open two tabs or use separate devices to play a match. For LAN testing, run `npm run web -- --host` and share the Network URL with players on the same network. The room server listens on port 3001 by default.

Vite forwards room requests to http://127.0.0.1:3001. To change its upstream, set `ROOM_SERVER_ORIGIN` before starting Vite. Set `EXPO_PUBLIC_ROOM_SERVER` to override the room URL for Expo. Set `PORT` when starting the room server to change its listen port. An HTTPS-hosted client needs an HTTPS room server.

## Production web build

Run `npm run web:build` and serve `dist/web`. To test the production output locally, run `npm run web:preview` while the room server is running. For hosting, forward HTTP `POST /room` and WebSocket `/live` from the website to the Node room server, or set `VITE_ROOM_SERVER` to a reachable room server URL before building. The Vite preview already forwards room requests.

## Deploy a public playtest

The Render Blueprint in `render.yaml` builds the web client and starts one Node service for the site and rooms. Push the project changes to GitHub, then create a Blueprint on Render using the repository. Share the resulting `.onrender.com` URL. Players just choose a nickname and avatar.

To test the same configuration locally, run `npm run web:build` followed by `npm run serve`. It serves the site and the room API on port 3001, so stop any separate room server on that port first. The Render free plan can sleep when idle, and a server restart clears active rooms.

## Classic rules

1. The host chooses a movie category, player limit, draw time and round count, then shares the room code.
2. Players pick Team A or B, or the host can shuffle them. The match starts once both teams have a player and everyone has a team.
3. Every player draws once per round, alternating teams while both have players left to draw. Only the drawer sees the title during play. Everyone else can guess.
4. A close guess earns up to 10 points for one edit, or 5 points for two edits on longer titles. Improving a close guess earns only the difference. The first correct guess earns 40–80 points based on time remaining, and the drawer earns half. Running out of time awards no additional points. The host can advance manually or set a results timeout when creating the room.
5. The final scoreboard adds individual points by team. Equal totals are a tie.

The game pushes updates over WebSockets. Other players see each stroke when the drawer releases the pointer. After a connection interruption, the client reconnects and reloads the current sketch. The room server keeps matches in memory. Restarting it clears rooms, and reloading a client drops its current session. Run a single server instance per group. Hot Seat is outside the Classic flow.

## Verify

```sh
npm run typecheck
npm run lint
npm run web:build
```
