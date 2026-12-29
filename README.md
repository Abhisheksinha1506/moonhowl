# Moonhowl

Open-source, online multiplayer social-deduction game (werewolf/mafia). Players join a lobby, pick hidden roles, and deduce who the mafia are through chat, votes, and night phases.

![moonhowl Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (TypeScript/CSS)"]
        UI["package.json, Dockerfile"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["OneDayPlayer, Classic"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["PostgreSQL, Three.js"]
        Audit["[AUDIT] All core CI/test/packaging checks present"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Repository layout

The codebase lives in `v2/` — an npm-workspaces monorepo:

- **`v2/server/`** — Node.js + Express + Socket.IO v4 + TypeScript (strict, ESM) game server, PostgreSQL/Prisma for accounts
- **`v2/client/`** — React 18 + Vite + TypeScript + Tailwind SPA

See [`v2/README.md`](v2/README.md) for setup and commands.

## Quick start (v2)

```bash
cd v2
npm install
cp server/.env.example server/.env   # set SESSION_SECRET at minimum
npm run dev                          # client on :5173, server on :8081
```

For accounts, set `DATABASE_URL` in `server/.env` to a Postgres database and run `cd server && npm run db:push`.

## Game modes

- **Classic** — full werewolf: day/night cycle, nominations, trials, executions, ~20 roles across town/mafia/neutral alignments
- **OneDay** — single-night card-swap mode in the style of One Night Ultimate Werewolf
- **Demo** — minimal example game mode
