import { useState } from "react";
import type { Socket } from "socket.io-client";
import { ChatLog } from "./ChatLog";
import type { ChatItem, LobbyGame } from "../types";

export function Lobby({
  games,
  gameTypes,
  lobbyPlayers,
  lobbyChat,
  socket,
  account,
  onLogout,
  onJoinGame,
  onShowAuth,
}: {
  games: LobbyGame[];
  gameTypes: string[];
  lobbyPlayers: string[];
  lobbyChat: ChatItem[];
  socket: Socket;
  account: { username: string } | null;
  onLogout: () => void;
  onJoinGame: (name: string, uid: string) => void;
  onShowAuth: (mode: "login" | "register") => void;
}) {
  const [chatInput, setChatInput] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState(gameTypes[0] ?? "Classic");
  const [createError, setCreateError] = useState("");

  const createGame = async () => {
    setCreateError("");
    const res = await fetch("/api/games", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, type: newType }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCreateError(data.error ?? "Failed to create game");
      return;
    }
    setShowCreate(false);
    setNewName("");
  };

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col p-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Moonhowl</h1>
        <div className="flex items-center gap-3">
          {account ? (
            <>
              <span className="text-sm text-neutral-400">{account.username}</span>
              <button
                onClick={onLogout}
                className="rounded bg-neutral-800 px-3 py-1 text-sm hover:bg-neutral-700"
              >
                Log out
              </button>
            </>
          ) : (
            <span className="flex items-center gap-3 text-sm text-neutral-500">
              guest
              <button onClick={() => onShowAuth("login")} className="text-blue-400 hover:underline">
                log in
              </button>
              <button onClick={() => onShowAuth("register")} className="text-blue-400 hover:underline">
                sign up
              </button>
            </span>
          )}
          <button
            onClick={() => setShowCreate(true)}
            className="rounded bg-blue-700 px-4 py-2 text-sm font-medium hover:bg-blue-600"
          >
            New game
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1fr_260px] gap-4">
        {/* games list */}
        <div className="min-h-0 overflow-y-auto">
          {games.length === 0 && (
            <p className="mt-10 text-center italic text-neutral-500">
              No games yet — create one to play!
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {games.map(g => (
              <button
                key={g.uid}
                onClick={() => {
                  socket.emit("gameClick", g.uid);
                  onJoinGame(g.name, g.uid);
                }}
                className="rounded-lg border border-neutral-700 bg-neutral-800/60 p-4 text-left transition hover:border-blue-600 hover:bg-neutral-800"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{g.name}</span>
                  <span
                    className={`text-xs font-medium uppercase ${
                      g.inPlay ? "text-red-400" : "text-green-400"
                    }`}
                  >
                    {g.inPlay ? "In play" : "Open"}
                  </span>
                </div>
                <div className="mt-1 text-xs text-neutral-400">
                  {g.type} · {g.players.length} player{g.players.length === 1 ? "" : "s"}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {g.players.map(p => (
                    <span key={p.username} className="text-xs" style={{ color: p.color }}>
                      {p.username}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* right column: players + lobby chat */}
        <div className="flex min-h-0 flex-col gap-4">
          <div className="rounded-lg border border-neutral-800 bg-neutral-900">
            <div className="border-b border-neutral-800 px-3 py-1 text-xs uppercase text-neutral-500">
              Players online
            </div>
            <ul className="max-h-32 overflow-y-auto p-2 text-sm">
              {lobbyPlayers.map(u => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </div>
          <div className="flex min-h-0 flex-1 flex-col rounded-lg border border-neutral-800 bg-neutral-900">
            <div className="border-b border-neutral-800 px-3 py-1 text-xs uppercase text-neutral-500">
              Lobby chat
            </div>
            <ChatLog items={lobbyChat} className="min-h-0 flex-1" />
            <form
              className="flex gap-2 border-t border-neutral-800 p-2"
              onSubmit={e => {
                e.preventDefault();
                const msg = chatInput.trim();
                if (!msg) return;
                socket.emit("lobbyMessage", msg);
                setChatInput("");
              }}
            >
              <input
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                maxLength={151}
                placeholder="Message..."
                className="flex-1 rounded bg-neutral-800 px-3 py-1.5 text-sm outline-none"
              />
              <button className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600">
                Send
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* create game modal */}
      {showCreate && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60">
          <div className="w-96 rounded-lg border border-neutral-700 bg-neutral-900 p-5">
            <h2 className="mb-4 text-lg font-semibold">Create a game</h2>
            <label className="mb-1 block text-xs uppercase text-neutral-500">Name</label>
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              maxLength={99}
              placeholder="Game name"
              className="mb-3 w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none"
            />
            <label className="mb-1 block text-xs uppercase text-neutral-500">Type</label>
            <select
              value={newType}
              onChange={e => setNewType(e.target.value)}
              className="mb-3 w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none"
            >
              {gameTypes.map(t => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {createError && <p className="mb-2 text-sm text-red-400">{createError}</p>}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowCreate(false)}
                className="rounded bg-neutral-700 px-4 py-2 text-sm hover:bg-neutral-600"
              >
                Cancel
              </button>
              <button
                onClick={createGame}
                className="rounded bg-blue-700 px-4 py-2 text-sm font-medium hover:bg-blue-600"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
