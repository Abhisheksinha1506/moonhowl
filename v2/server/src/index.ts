import "dotenv/config";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import session from "express-session";
import cookieParser from "cookie-parser";
import { Server as SocketServer, type Socket } from "socket.io";
import PgSession from "connect-pg-simple";
import pg from "pg";
import bcrypt from "bcryptjs";
import { Filter } from "bad-words";
import { PrismaClient } from "@prisma/client";
import { Server } from "./core/server.js";
import { Colors } from "./core/utils.js";
import { createGame, availableGameTypes, GAME_TYPES } from "./games/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = parseInt(process.env.PORT ?? "8081", 10);
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  console.error("SESSION_SECRET is not set. Copy .env.example to .env and configure it.");
  process.exit(1);
}

const hasDatabase = !!process.env.DATABASE_URL;
if (!hasDatabase) {
  console.warn("DATABASE_URL not set — using in-memory sessions; accounts disabled.");
}
const prisma = hasDatabase ? new PrismaClient() : (undefined as unknown as PrismaClient);
const gameServer = new Server();
if (process.env.NODE_ENV !== "production") {
  gameServer.setDebug();
}

const profanityFilter = new Filter();
profanityFilter.addWords(
  "wtf", "hell", "damn", "ass", "crap", "shit", "bitch", "bastard",
  "dick", "pussy", "cunt", "whore", "slut", "fag", "nigger", "nigga", "retard",
);

// ---------- HTTP / Express ----------

const app = express();
const httpServer = http.createServer(app);
const io = new SocketServer(httpServer, {
  cors: { origin: true, credentials: true },
});

const pgPool = hasDatabase
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
  : (undefined as unknown as pg.Pool);
const PgStore = PgSession(session);

const sessionMiddleware = session({
  store: hasDatabase
    ? new PgStore({ pool: pgPool, tableName: "session" })
    : undefined, // falls back to MemoryStore
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24 * 30,
  },
});

app.use(express.json());
app.use(cookieParser());
app.use(sessionMiddleware);

//share the session with socket.io handshakes
io.use((socket, next) => {
  sessionMiddleware(
    socket.request as express.Request,
    {} as express.Response,
    (err?: unknown) => next(err as Error | undefined),
  );
});

type SessionData = session.SessionData & {
  userId?: string;
  username?: string;
  socketID?: string;
};

function currentUser(req: express.Request) {
  const s = req.session as SessionData;
  if (s.userId) return { id: s.userId, username: s.username };
  return null;
}

// ---------- Auth API ----------

app.post("/api/register", async (req, res) => {
  if (!hasDatabase) { res.status(503).json({ error: "Accounts are disabled (no database configured)" }); return; }
  const { username, email, password } = req.body ?? {};
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.length === 0 ||
    username.length > 24 ||
    !/^[A-Za-z0-9 _-]+$/.test(username)
  ) {
    res.status(400).json({ error: "Invalid username" });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: "Password must be 8-128 characters" });
    return;
  }
  if (profanityFilter.isProfane(username)) {
    res.status(400).json({ error: "Username cannot contain profanity" });
    return;
  }
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    res.status(409).json({ error: "Username already taken" });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { username, email: typeof email === "string" ? email : null, passwordHash },
  });
  const s = req.session as SessionData;
  s.userId = user.id;
  s.username = user.username;
  req.session.save(() => {
    res.json({ ok: true, username: user.username });
  });
});

app.post("/api/login", async (req, res) => {
  if (!hasDatabase) { res.status(503).json({ error: "Accounts are disabled (no database configured)" }); return; }
  const { username, password } = req.body ?? {};
  if (typeof username !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Missing credentials" });
    return;
  }
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Incorrect username or password" });
    return;
  }
  const s = req.session as SessionData;
  s.userId = user.id;
  s.username = user.username;
  req.session.save(() => {
    res.json({ ok: true, username: user.username });
  });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

app.get("/api/me", (req, res) => {
  res.json({ user: currentUser(req) });
});

app.get("/api/lobby", (_req, res) => {
  res.json({
    games: gameServer.games.map((g, i) => ({
      name: g.name,
      type: g.gameType,
      uid: g.uid,
      inPlay: g.inPlay,
      playerCount: g.playerCount,
      minPlayers: g.minPlayerCount,
      maxPlayers: g.maxPlayerCount,
      players: g.usernameColorPairs,
    })),
    gameTypes: availableGameTypes(),
  });
});

app.post("/api/games", (req, res) => {
  const { name, type } = req.body ?? {};
  if (typeof name !== "string" || typeof type !== "string" || name.length === 0 || name.length >= 100) {
    res.status(400).json({ error: "Invalid game name" });
    return;
  }
  if (profanityFilter.isProfane(name)) {
    res.status(400).json({ error: "Game names cannot contain profanity." });
    return;
  }
  if (!GAME_TYPES[type]) {
    res.status(400).json({ error: "Unknown game type" });
    return;
  }
  for (const g of gameServer.games) {
    if (g.name === name) {
      res.status(409).json({ error: "This game name is already taken." });
      return;
    }
  }
  const uid = (gameServer.numberOfGames + 1).toString();
  const game = createGame(gameServer, type, name, uid);
  if (!game) {
    res.status(500).json({ error: "Failed to create game" });
    return;
  }
  gameServer.addGame(game);
  res.json({ ok: true, uid: game.uid });
});

// ---------- Static client (production build) ----------

const clientDist = path.resolve(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

// ---------- Socket.IO ----------

let playerCounter = 0;

io.on("connection", (socket: Socket) => {
  const sessionSocketID = (socket.request as express.Request & { session?: SessionData }).session
    ?.socketID as string | undefined;
  const sessionObj = (socket.request as express.Request & { session?: SessionData }).session;
  if (sessionObj && !sessionObj.socketID) {
    sessionObj.socketID = socket.id;
    sessionObj.save?.(() => {});
  }
  const sessionId = sessionSocketID ?? socket.id;

  playerCounter++;
  const thisPlayerId = playerCounter.toString();
  const oldPlayerId = gameServer.addUser(socket, sessionId, thisPlayerId);
  const playerId = oldPlayerId ?? thisPlayerId;
  let lastMessageTime = 0;
  let lastLobbyTime = 0;

  socket.on("reloadClient", () => {
    gameServer.reloadClient(playerId);
  });

  socket.on("message", (msg: string) => {
    if (typeof msg !== "string") return;
    if (msg[0] === "/") {
      gameServer.receive(playerId, msg);
      return;
    }
    //exclude commands from filtering (they start with a forward slash);
    //filter for spam (consecutive messages within 1/2 a second)
    const now = Date.now();
    if (now - lastMessageTime < 500) {
      socket.emit("message", [{ text: "Please do not spam the chat" }]);
      lastMessageTime = now;
    } else {
      lastMessageTime = now;
      gameServer.receive(playerId, msg);
    }
  });

  socket.on("leaveGame", () => {
    gameServer.leaveGame(playerId);
  });

  socket.on("disconnect", () => {
    gameServer.removeSocketFromPlayer(playerId, socket);
    gameServer.kick(playerId);
  });

  socket.on("gameClick", (gameId: string) => {
    if (!Number.isNaN(parseInt(gameId))) {
      gameServer.gameClick(playerId, gameId);
    }
  });

  socket.on("localGameClick", (name: string, gameId: string) => {
    gameServer.receive(playerId, name);
    if (
      gameServer.getUser(playerId) != undefined &&
      gameServer.getGameById(gameId) != undefined
    ) {
      gameServer.gameClick(playerId, gameId);
    }
  });

  socket.on("lobbyMessage", (msg: string) => {
    if (typeof msg !== "string") return;
    const now = Date.now();
    if (now - lastLobbyTime < 500) {
      lastLobbyTime = now;
      socket.emit("lobbyMessage", [
        {
          text: "Chat: Please do not spam the chat",
          color: Colors.standardWhite,
        },
      ]);
    } else {
      lastLobbyTime = now;
      gameServer.receiveLobbyMessage(playerId, msg);
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`Moonhowl listening on http://localhost:${PORT}`);
});
