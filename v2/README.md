# Moonhowl

An open-source, online multiplayer social-deduction (werewolf/mafia) game.

## Stack

| Layer    | Technology |
|----------|------------|
| Server   | Node.js, Express, Socket.IO v4, TypeScript (strict, ESM) |
| Database | PostgreSQL via Prisma (accounts + sessions); in-memory fallback without `DATABASE_URL` |
| Client   | Vite, React 18, TypeScript, Tailwind CSS, socket.io-client |
| Tests    | Vitest |

## Project structure

```
v2/
├── package.json          # npm workspaces root
├── server/
│   ├── prisma/schema.prisma
│   └── src/
│       ├── index.ts      # Express + Socket.IO bootstrap, REST + WS routes
│       ├── core/         # Game engine: Game, User, Server, MessageRoom, utils
│       └── games/        # Game modes: classic/, oneDay/, demo/, registry (index.ts)
└── client/
    └── src/
        ├── App.tsx       # Socket wiring + landing/auth screens
        └── components/   # Lobby, GameView, ChatLog
```

## Getting started

```bash
npm install                 # from v2/
cp server/.env.example server/.env   # then edit values
```

### Without a database (quick start)

Accounts are disabled but everything else works — leave `DATABASE_URL` unset:

```bash
npm run dev                 # server on :8081 (tsx watch), client on :5173 (vite)
```

Open http://localhost:5173 — Vite proxies `/api` and `/socket.io` to the server.

### With PostgreSQL (accounts enabled)

```bash
# 1. Create a database, then set DATABASE_URL in server/.env
cd server
npm run db:generate         # generate Prisma client
npm run db:push             # create tables
cd ..
npm run dev
```

## Environment variables (`server/.env`)

| Variable          | Required | Description                                  |
|-------------------|----------|----------------------------------------------|
| `SESSION_SECRET`  | yes      | Long random string for express-session       |
| `ADMIN_PASSWORD`  | no       | Password for `!` admin commands (default: none) |
| `PORT`            | no       | Server port (default: 8081)                  |
| `DATABASE_URL`    | no       | Postgres connection string; unset = no accounts |

## Commands

From `v2/`:

```bash
npm run dev         # run server + client in dev mode
npm run build       # build both workspaces
npm run typecheck   # typecheck both workspaces
npm test            # run server Vitest suite
```

From `v2/server`:

```bash
npm run dev         # tsx watch src/index.ts
npm run build       # tsc → dist/
npm start           # node dist/index.js (serves client/dist too)
npm test            # vitest run
npm run db:migrate  # prisma migrate dev
npm run docs        # regenerate API docs into ../../docs (TypeDoc)
```

From `v2/client`:

```bash
npm run dev         # vite dev server
npm run build       # tsc -b && vite build → dist/
npm run preview     # preview production build
```

## Deployment

`npm run build` at the root produces `server/dist` and `client/dist`. The server serves `client/dist` statically in production, so a single Node process on `PORT` is all you need:

```bash
npm run build
cd server && npm start
```

### Docker (v2)

A multi-stage `Dockerfile` at the repository root builds the `v2/` directory and produces a slim runtime image:

```bash
docker build -t moonhowl-v2 .   # run from the repo root
docker run -p 8081:8081 -e SESSION_SECRET=... moonhowl-v2
```

Add `-e DATABASE_URL=...` to enable accounts (the Postgres server must be reachable from the container).

## Protocol notes

- Client → server socket events: `message`, `lobbyMessage`, `gameClick`, `localGameClick`, `leaveGame`, `reloadClient`
- Server → client events include: `message`, `lobbyMessage`, `updateGame`, `addPlayerToGameList`, `makeHost`, `headerTextMessage`, `setTitle`, `setTime`, `canVote`, `ownInfoSend`, `sound`, and game-specific events — see `server/src/core/user.ts` for the full list.
- Game modes register in `server/src/games/index.ts` (`GAME_TYPES`); add new modes there.
- In-game commands: Classic supports `/vote`, `/unvote`, `/guilty`, `/innocent` and admin `!` commands (`!roles`, `!show`, `!daytime`); OneDay supports `!roundtime`, `!sround`, `!yell`, `!show N`, `!set N`, `!default N`.

