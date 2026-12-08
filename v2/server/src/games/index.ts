import type { Game } from "../core/game.js";
import type { Server } from "../core/server.js";
import { Classic } from "./classic/classic.js";
import { OneDay } from "./oneDay/oneDay.js";
import { Demo } from "./demo/demo.js";

export interface GameConstructor {
  new (server: Server, name: string, uid: string): Game;
}

export const GAME_TYPES: Record<string, { constructor: GameConstructor; title: string; author: string }> = {
  Classic: { constructor: Classic, title: "Moonhowl-Classic", author: "Moonhowl contributors" },
  OneDay: { constructor: OneDay, title: "Moonhowl-OneDay", author: "Moonhowl contributors" },
  Demo: { constructor: Demo, title: "Moonhowl-Demo", author: "Moonhowl contributors" },
};

export function createGame(
  server: Server,
  type: string,
  name: string,
  uid: string,
): Game | undefined {
  const entry = GAME_TYPES[type];
  if (!entry) return undefined;
  return new entry.constructor(server, name, uid);
}

export function availableGameTypes() {
  return Object.keys(GAME_TYPES);
}
