# Moonhowl

Open-source, online multiplayer social-deduction game (werewolf/mafia). Players join a lobby, pick hidden roles, and deduce who the mafia are through chat, votes, and night phases.

```mermaid
flowchart LR
    Client["React client<br/>v2/client"] <-->|"Socket.IO: chat, votes, game state"| Server["Express game server<br/>v2/server"]
    Client -->|"HTTP: accounts and sessions"| Server
    Server --> Games["Game modes<br/>Classic, OneDay, Demo"]
    Server -->|"optional: DATABASE_URL"| DB[("PostgreSQL<br/>users and sessions")]
```

## Repository layout

The codebase lives in `v2/` — an npm-workspaces monorepo:

- **`v2/server/`** — Node.js + Express + Socket.IO v4 + TypeScript (strict, ESM) game server, PostgreSQL/Prisma for accounts
- **`v2/client/`** — React 18 + Vite + TypeScript + Tailwind SPA

See [`v2/README.md`](v2/README.md) for detailed setup and commands.

## Quick start (v2)

```bash
cd v2
npm install
cp server/.env.example server/.env   # set SESSION_SECRET at minimum
npm run dev                          # client on :5173, server on :8081
```

For accounts, set `DATABASE_URL` in `server/.env` to a Postgres database and run `cd v2/server && npm run db:push`.

### Root Scripts

From the repository root (`package.json`), the following convenience scripts delegate to `v2/`:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start both client and server in development mode |
| `npm run build` | Build `v2` client and server |
| `npm run typecheck` | Run TypeScript type checking across `v2` |
| `npm run test` | Run the `v2` test suite |
| `npm run docs` | Generate API documentation (`v2/server`) |

### Docker

A root [`Dockerfile`](Dockerfile) is included for containerized builds:

```bash
docker build -t moonhowl .
```

## Game modes

- **Classic** — full werewolf: day/night cycle, nominations, trials, executions, ~20 roles across town/mafia/neutral alignments
- **OneDay** — single-night card-swap mode in the style of One Night Ultimate Werewolf
- **Demo** — minimal example game mode
