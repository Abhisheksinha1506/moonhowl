# Moonhowl

![Concept art: Townsfolk gather by lantern light beneath a vast moon; the shadow of the accused falls on the town hall as a wolf.](concept-art.svg)

> The fully-featured online multiplayer mafia game.

## About:

Moonhowl is an online multiplayer adaptation of the classic game of Mafia. This is a social deception game in which a team of evil mafia players hide amongst the innocent townsfolk, attempting to pick them off one by one during the dark nights. But the town members have a way to fight back; every day they hold a trial in the main square where the population votes on who they think is a member of the mafia. The player with the most votes is removed from the game, and so it continues day by day until either the mafia are all dead, or they are the only ones left standing.

Moonhowl is 100% free and open source, and is designed to be modifiable in every way. You can create your own games, roles and mechanics using the core engine, and then add them in. If you are interested in contributing, read [CONTRIBUTING.md](CONTRIBUTING.md), or head over to the #dev channel on the Moonhowl Discord.

## Repository layout

- **`v2/server/`** — Node.js + Express + Socket.IO v4 + TypeScript game server
- **`v2/client/`** — React 18 + Vite + Tailwind client

See [`v2/README.md`](../v2/README.md) for setup and commands.

## Features:

- Many games can run at once using the lobby system.
- Easy to use graphical interface.
- Multiple game modes.
- You can use the core engine to create new game modes.

## The Game Modes:

- Classic: A classic game of mafia lasting multiple nights. Featuring mafiosos, doctors, cops and vigilantes. For 5+ players.

- OneDay: This is a very different game from conventional mafia. During the night, your cards are stolen, swapped, carefully inspected and drunkenly taken by accident.
  It's up to you to piece together the truth (if you're a townie) or bluff your way to victory (if you're an evil werewolf),
  in the Trial, where you'll be voting to kill the werewolves among you. For 3-7 players.

- Mafia execution, Mission games haven't been started yet: maybe you could help write them?

## Quick start (v2)

```bash
cd v2
npm install
cp server/.env.example server/.env   # set SESSION_SECRET at minimum
npm run dev                          # client on :5173, server on :8081
```

For accounts, set `DATABASE_URL` in `server/.env` to a Postgres database and run `cd server && npm run db:push`.

A production Docker image can be built from the repo root with `docker build -t moonhowl-v2 .`

## Documentation

API documentation for the v2 server is generated with TypeDoc into [`docs/`](../docs/index.html) — regenerate with `npm run docs` from `v2/server`.

