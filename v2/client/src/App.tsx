import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { Lobby } from "./components/Lobby";
import { GameView } from "./components/GameView";
import { playSound } from "./sounds";
import {
  initialGameState,
  type ChatItem,
  type ChatMessage,
  type GamePlayer,
  type GameState,
  type LobbyGame,
  type Phrase,
} from "./types";

type View = "landing" | "lobby" | "game";

let itemId = 0;
const nextId = () => ++itemId;

function toChatItem(msg: ChatMessage, backgroundColor?: string): ChatItem {
  return { id: nextId(), msg, backgroundColor };
}

export default function App() {
  const socketRef = useRef<Socket | null>(null);
  const [view, setView] = useState<View>("landing");
  const [registered, setRegistered] = useState(false);
  const [username, setUsername] = useState("");
  const [regError, setRegError] = useState("");
  const [nickname, setNickname] = useState("");
  const [account, setAccount] = useState<{ username: string } | null>(null);
  const [showAuth, setShowAuth] = useState<"login" | "register" | null>(null);

  const [games, setGames] = useState<LobbyGame[]>([]);
  const [gameTypes, setGameTypes] = useState<string[]>([]);
  const [lobbyPlayers, setLobbyPlayers] = useState<string[]>([]);
  const [lobbyChat, setLobbyChat] = useState<ChatItem[]>([]);
  const [game, setGame] = useState<GameState>(initialGameState);
  const [leaveConfirm, setLeaveConfirm] = useState(false);

  // fetch lobby snapshot + account on mount
  useEffect(() => {
    fetch("/api/lobby")
      .then(r => r.json())
      .then(data => {
        setGameTypes(data.gameTypes ?? []);
        setGames(
          (data.games ?? []).map((g: any) => ({
            name: g.name,
            type: g.type,
            uid: g.uid,
            inPlay: g.inPlay,
            status: g.inPlay ? "IN PLAY" : "OPEN",
            players: g.players ?? [],
          })),
        );
      })
      .catch(() => {});
    fetch("/api/me")
      .then(r => r.json())
      .then(data => {
        if (data.user) setAccount(data.user);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const socket = io();
    socketRef.current = socket;

    const patchGame = (fn: (g: GameState) => GameState) =>
      setGame(prev => fn(prev));

    const patchLobbyGame = (uid: string, fn: (g: LobbyGame) => LobbyGame) =>
      setGames(prev => prev.map(g => (g.uid === uid ? fn(g) : g)));

    socket.on("transitionToLobby", () => {
      setView("lobby");
      setLeaveConfirm(false);
    });

    socket.on("transitionToGame", (name: string, uid: string, inPlay: boolean) => {
      setGame(prev => ({
        ...initialGameState(),
        name,
        uid,
        inPlay,
        players: prev.players,
      }));
      setView("game");
      setLeaveConfirm(false);
    });

    socket.on("message", (msg: ChatMessage, bg?: string) => {
      patchGame(g => ({ ...g, chatMessages: [...g.chatMessages, toChatItem(msg, bg)] }));
    });

    socket.on("headerTextMessage", (phrases: ChatMessage) => {
      patchGame(g => ({ ...g, banners: [...g.banners, phrases] }));
    });

    socket.on("restart", () => {
      setGame(initialGameState());
      setView("lobby");
      setRegistered(false);
      setLeaveConfirm(false);
    });

    socket.on("registered", (name: string) => {
      setRegistered(true);
      setUsername(name);
      setRegError("");
      setView("lobby");
    });

    socket.on("registrationError", (error: string) => {
      setRegError(error);
    });

    socket.on("setTitle", (title: string) => {
      document.title = title;
    });

    socket.on("reloadClient", () => {
      if (document.hidden) window.location.reload();
    });

    socket.on("newGame", () => {
      patchGame(g => ({ ...g, inPlay: true }));
    });

    socket.on("endChat", () => {
      patchGame(g => ({ ...g, ended: true, inPlay: false, canVote: false }));
      setLeaveConfirm(false);
    });

    socket.on("sound", (sound: string) => playSound(sound));

    socket.on("lobbyMessage", (msg: ChatMessage) => {
      setLobbyChat(prev => [...prev, toChatItem(msg)]);
    });

    socket.on("addNewGameToLobby", (name: string, type: string, uid: string) => {
      setGames(prev => [
        { name, type, uid, inPlay: false, status: "OPEN", players: [] },
        ...prev.filter(g => g.uid !== uid),
      ]);
    });

    socket.on("removeGameFromLobby", (uid: string) => {
      setGames(prev => prev.filter(g => g.uid !== uid));
    });

    socket.on("updateGame", (
      _name: string,
      playerNames: string[],
      playerColors: string[],
      uid: string,
      inPlay: boolean,
    ) => {
      patchLobbyGame(String(uid), g => ({
        ...g,
        inPlay,
        status: inPlay ? "IN PLAY" : "OPEN",
        players: playerNames.map((username, i) => ({
          username,
          color: playerColors[i] ?? "#cecece",
        })),
      }));
    });

    socket.on("addPlayerToGameList", (name: string, color: string, uid: string) => {
      patchLobbyGame(String(uid), g =>
        g.players.some(p => p.username === name)
          ? g
          : { ...g, players: [...g.players, { username: name, color }] },
      );
    });

    socket.on("removePlayerFromGameList", (name: string, uid: string) => {
      patchLobbyGame(String(uid), g => ({
        ...g,
        players: g.players.filter(p => p.username !== name && p.username !== " " + name),
      }));
    });

    socket.on("markGameStatusInLobby", (uid: string, status: string) => {
      patchLobbyGame(String(uid), g => ({
        ...g,
        status,
        inPlay: status === "IN PLAY",
        players: status === "OPEN" ? [] : g.players,
      }));
    });

    socket.on("addPlayerToLobbyList", (name: string) => {
      setLobbyPlayers(prev => (prev.includes(name) ? prev : [...prev, name]));
    });

    socket.on("removePlayerFromLobbyList", (name: string) => {
      setLobbyPlayers(prev => prev.filter(u => u !== name));
    });

    // ---- in-game side panels ----

    const upsertPlayer = (username: string, color?: string) => {
      patchGame(g => {
        const existing = g.players.find(p => p.username === username);
        if (existing) return g;
        const p: GamePlayer = {
          username,
          color: color ?? "#cecece",
          dead: false,
          hanged: false,
          gone: false,
        };
        return { ...g, players: [...g.players, p] };
      });
    };

    socket.on("rightMessage", (msg: ChatMessage) => {
      // rightMessage carries player-list entries: [{text: username, color}]
      const first = msg[0];
      if (first?.text) upsertPlayer(first.text.trim(), first.color);
    });

    socket.on("leftMessage", (msg: ChatMessage) => {
      patchGame(g => ({ ...g, leftMessages: [...g.leftMessages, toChatItem(msg)] }));
    });

    socket.on("removeRight", (name: string) => {
      patchGame(g => ({
        ...g,
        players: g.players.map(p =>
          p.username === name || p.username === " " + name
            ? { ...p, gone: true }
            : p,
        ),
      }));
    });

    socket.on("removeLeft", () => {});

    socket.on("lineThroughPlayer", (name: string) => {
      patchGame(g => ({
        ...g,
        players: g.players.map(p =>
          p.username === name || p.username === " " + name ? { ...p, dead: true } : p,
        ),
      }));
    });

    socket.on("markAsDead", (name: string) => {
      patchGame(g => ({
        ...g,
        players: g.players.map(p =>
          p.username === name || p.username === " " + name ? { ...p, dead: true } : p,
        ),
      }));
    });

    socket.on("hang", (usernames: string[]) => {
      patchGame(g => ({
        ...g,
        players: g.players.map(p =>
          usernames.includes(p.username) ? { ...p, hanged: true, dead: true } : p,
        ),
      }));
    });

    socket.on("resetGallows", () => {});

    socket.on("setTime", (time: number, warn: number) => {
      patchGame(g => ({ ...g, timeLeft: time, warnAt: warn }));
    });

    socket.on("canVote", () => patchGame(g => ({ ...g, canVote: true })));
    socket.on("cannotVote", () => patchGame(g => ({ ...g, canVote: false })));
    socket.on("cancelVoteEffect", () => patchGame(g => ({ ...g, votedFor: "" })));

    socket.on("selectPlayer", (name: string) => {
      patchGame(g => ({ ...g, votedFor: name.trim() }));
    });

    socket.on("finalVerdict", () => patchGame(g => ({ ...g, showVerdict: true })));
    socket.on("endVerdict", () => patchGame(g => ({ ...g, showVerdict: false })));

    socket.on("ownInfoSend", (name: string, role: string, color: string) => {
      patchGame(g => ({ ...g, ownInfo: { username: name, role, color } }));
    });

    socket.on("role", (role: string, color: string) => {
      patchGame(g => ({
        ...g,
        ownInfo: g.ownInfo ? { ...g.ownInfo, role, color } : { username: "", role, color },
      }));
    });

    socket.on("allPlayers", (names: string[]) => {
      patchGame(g => ({
        ...g,
        players: names.map(n => {
          const existing = g.players.find(p => p.username === n);
          return existing ?? { username: n, color: "#cecece", dead: false, hanged: false, gone: false };
        }),
      }));
    });

    socket.on("makeHost", () => {});
    socket.on("removeHostPrivileges", () => {});

    return () => {
      socket.close();
    };
  }, []);

  const socket = socketRef.current;

  const submitNickname = () => {
    const name = nickname.trim();
    if (!name || !socketRef.current) return;
    setRegError("");
    socketRef.current.emit("message", name);
    setNickname("");
  };

  const onBannerExpire = useCallback(() => {
    setGame(g => ({ ...g, banners: g.banners.slice(1) }));
  }, []);

  const doLogout = async () => {
    await fetch("/api/logout", { method: "POST" });
    setAccount(null);
    window.location.reload();
  };

  // ---------- Landing ----------
  if (view === "landing") {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="w-96 rounded-xl border border-neutral-800 bg-neutral-900 p-8">
          <h1 className="mb-1 text-center text-3xl font-bold tracking-wide">
            Open<span className="text-red-500">Werewolf</span>
          </h1>
          <p className="mb-6 text-center text-sm text-neutral-500">
            Social deduction, online. Pick a nickname to enter the lobby.
          </p>

          <form
            onSubmit={e => {
              e.preventDefault();
              submitNickname();
            }}
          >
            <input
              value={nickname}
              onChange={e => setNickname(e.target.value)}
              maxLength={12}
              placeholder="Enter a nickname..."
              autoFocus
              className="mb-2 w-full rounded-lg bg-neutral-800 px-4 py-3 text-center text-lg outline-none placeholder:text-neutral-500"
            />
            {regError && <p className="mb-2 text-center text-sm text-red-400">{regError}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-red-700 py-3 font-semibold hover:bg-red-600"
            >
              Enter lobby
            </button>
          </form>

          <div className="mt-6 border-t border-neutral-800 pt-4 text-center">
            {account ? (
              <p className="text-sm text-neutral-400">
                Signed in as <span className="text-neutral-200">{account.username}</span>
                {" · "}
                <button onClick={doLogout} className="text-blue-400 hover:underline">
                  log out
                </button>
              </p>
            ) : (
              <div className="flex justify-center gap-4 text-sm">
                <button onClick={() => setShowAuth("login")} className="text-blue-400 hover:underline">
                  Log in
                </button>
                <button onClick={() => setShowAuth("register")} className="text-blue-400 hover:underline">
                  Create account
                </button>
              </div>
            )}
          </div>
        </div>

        {showAuth && (
          <AuthModal
            mode={showAuth}
            onClose={() => setShowAuth(null)}
            onSuccess={user => {
              setAccount(user);
              setShowAuth(null);
            }}
          />
        )}
      </div>
    );
  }

  // ---------- Lobby ----------
  if (view === "lobby") {
    return (
      <>
        <Lobby
          games={games}
          gameTypes={gameTypes}
          lobbyPlayers={lobbyPlayers}
          lobbyChat={lobbyChat}
          socket={socket!}
          account={account}
          onLogout={doLogout}
          onJoinGame={(name, uid) => {
            setGame(prev => ({ ...initialGameState(), name, uid, players: prev.players }));
            setView("game");
            setLeaveConfirm(false);
          }}
          onShowAuth={setShowAuth}
        />
        {showAuth && (
          <AuthModal
            mode={showAuth}
            onClose={() => setShowAuth(null)}
            onSuccess={user => {
              setAccount(user);
              setShowAuth(null);
            }}
          />
        )}
      </>
    );
  }

  // ---------- Game ----------
  return (
    <div className="flex h-full flex-col">
      {leaveConfirm ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="w-80 rounded-lg border border-neutral-700 bg-neutral-900 p-5 text-center">
            <p className="mb-4">Leave this game?</p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => setLeaveConfirm(false)}
                className="rounded bg-neutral-700 px-4 py-2 text-sm hover:bg-neutral-600"
              >
                Stay
              </button>
              <button
                onClick={() => {
                  const wasInPlay = game.inPlay;
                  socket?.emit("leaveGame");
                  setGame(initialGameState());
                  // leaving mid-game removes the player server-side entirely
                  setView(wasInPlay ? "landing" : "lobby");
                }}
                className="rounded bg-red-700 px-4 py-2 text-sm font-medium hover:bg-red-600"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <GameView
            game={game}
            socket={socket!}
            onLeaveRequest={() => setLeaveConfirm(true)}
            onBannerExpire={onBannerExpire}
          />
        </div>
      )}
    </div>
  );
}

// ---------- Auth modal ----------

function AuthModal({
  mode,
  onClose,
  onSuccess,
}: {
  mode: "login" | "register";
  onClose: () => void;
  onSuccess: (user: { username: string }) => void;
}) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (mode === "register" && password !== repeat) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      onSuccess({ username: data.username ?? username });
    } else {
      setError(data.error ?? "Something went wrong");
    }
  };

  const inputCls =
    "w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none placeholder:text-neutral-500";

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60">
      <div className="w-96 rounded-lg border border-neutral-700 bg-neutral-900 p-6">
        <h2 className="mb-4 text-lg font-semibold capitalize">{mode}</h2>
        <div className="space-y-3">
          <input
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="Username"
            className={inputCls}
          />
          {mode === "register" && (
            <input
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Email (optional)"
              className={inputCls}
            />
          )}
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password"
            className={inputCls}
          />
          {mode === "register" && (
            <input
              type="password"
              value={repeat}
              onChange={e => setRepeat(e.target.value)}
              placeholder="Repeat password"
              className={inputCls}
            />
          )}
        </div>
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded bg-neutral-700 px-4 py-2 text-sm hover:bg-neutral-600"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={busy}
            className="rounded bg-blue-700 px-4 py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-50"
          >
            {busy ? "..." : mode === "login" ? "Log in" : "Sign up"}
          </button>
        </div>
      </div>
    </div>
  );
}
