import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { ChatLog, Banner } from "./ChatLog";
import type { GameState } from "../types";

function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function GameView({
  game,
  socket,
  onLeaveRequest,
  onBannerExpire,
}: {
  game: GameState;
  socket: Socket;
  onLeaveRequest: () => void;
  onBannerExpire: () => void;
}) {
  const [input, setInput] = useState("");
  const [timeLeft, setTimeLeft] = useState(game.timeLeft);
  const endRef = useRef<HTMLDivElement>(null);

  // countdown timer driven by setTime events
  useEffect(() => {
    setTimeLeft(game.timeLeft);
  }, [game.timeLeft]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const started = Date.now();
    const target = timeLeft;
    const t = setInterval(() => {
      setTimeLeft(Math.max(0, target - (Date.now() - started)));
    }, 250);
    return () => clearInterval(t);
  }, [game.timeLeft]);

  const send = () => {
    const msg = input.trim();
    if (!msg) return;
    socket.emit("message", msg);
    setInput("");
  };

  const clickPlayer = (username: string) => {
    if (!game.canVote) return;
    if (game.votedFor === username) {
      socket.emit("message", "/unvote");
    } else {
      socket.emit("message", "/vote " + username);
    }
  };

  const timerColor =
    timeLeft > 0 && timeLeft <= game.warnAt ? "text-red-500" : "text-neutral-300";

  const alivePlayers = game.players.filter(p => !p.gone);

  return (
    <div className="relative flex h-full flex-col">
      <Banner banners={game.banners} onExpire={onBannerExpire} />

      {/* top bar */}
      <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold text-neutral-100">{game.name}</span>
          {game.ownInfo && (
            <span className="text-sm">
              {game.ownInfo.username} -{" "}
              <span style={{ color: game.ownInfo.color }}>{game.ownInfo.role}</span>
            </span>
          )}
          {game.inPlay && !game.ended && (
            <span className="text-xs uppercase tracking-wider text-green-500">in play</span>
          )}
          {game.ended && (
            <span className="text-xs uppercase tracking-wider text-yellow-500">game over</span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className={`font-mono text-lg ${timerColor}`}>
            Time: {formatTime(timeLeft)}
          </span>
          <button
            onClick={onLeaveRequest}
            className="rounded bg-neutral-800 px-3 py-1 text-sm hover:bg-neutral-700"
          >
            Leave game
          </button>
        </div>
      </div>

      {/* verdict buttons */}
      {game.showVerdict && (
        <div className="flex justify-center gap-4 border-b border-neutral-800 bg-neutral-950/60 py-3">
          <button
            onClick={() => socket.emit("message", "/guilty")}
            className="rounded bg-red-700 px-6 py-2 font-semibold text-white hover:bg-red-600"
          >
            Guilty
          </button>
          <button
            onClick={() => socket.emit("message", "/innocent")}
            className="rounded bg-green-700 px-6 py-2 font-semibold text-white hover:bg-green-600"
          >
            Innocent
          </button>
        </div>
      )}

      {/* main 3-column layout */}
      <div className="grid min-h-0 flex-1 grid-cols-[220px_1fr_220px]">
        {/* left: roles / system info */}
        <div className="border-r border-neutral-800">
          <div className="border-b border-neutral-800 px-2 py-1 text-xs uppercase text-neutral-500">
            Info
          </div>
          <ChatLog items={game.leftMessages} className="h-full" />
        </div>

        {/* center: chat */}
        <div className="flex min-h-0 flex-col">
          <ChatLog items={game.chatMessages} className="min-h-0 flex-1" />
          <div ref={endRef} />
          <form
            className="flex gap-2 border-t border-neutral-800 p-2"
            onSubmit={e => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              maxLength={151}
              placeholder={game.inPlay ? "Type a message or /command..." : "Type /start to start early..."}
              className="flex-1 rounded bg-neutral-800 px-3 py-2 text-sm outline-none placeholder:text-neutral-500"
            />
            <button
              type="submit"
              className="rounded bg-blue-700 px-4 py-2 text-sm font-medium hover:bg-blue-600"
            >
              Send
            </button>
          </form>
          <div className="border-t border-neutral-800 px-3 py-1 text-[11px] text-neutral-500">
            Commands: /vote name, /unvote, /guilty, /innocent, /rules — click a player to vote
          </div>
        </div>

        {/* right: players */}
        <div className="border-l border-neutral-800">
          <div className="border-b border-neutral-800 px-2 py-1 text-xs uppercase text-neutral-500">
            Players {game.canVote && <span className="text-green-500">(voting)</span>}
          </div>
          <ul className="overflow-y-auto p-2">
            {alivePlayers.map(p => {
              const isVoted = game.votedFor === p.username;
              return (
                <li key={p.username}>
                  <button
                    onClick={() => clickPlayer(p.username)}
                    disabled={!game.canVote}
                    className={`block w-full rounded px-2 py-1 text-left text-sm ${
                      isVoted ? "bg-blue-900/60" : "hover:bg-neutral-800"
                    } ${game.canVote ? "cursor-pointer" : "cursor-default"}`}
                  >
                    <span
                      className={p.dead ? "text-neutral-500 line-through" : ""}
                      style={{ color: p.dead ? undefined : p.color }}
                    >
                      {p.hanged ? "† " : ""}
                      {p.username}
                    </span>
                    {isVoted && <span className="ml-1 text-xs text-blue-400">✓</span>}
                  </button>
                </li>
              );
            })}
            {game.players
              .filter(p => p.gone)
              .map(p => (
                <li key={p.username} className="px-2 py-1 text-sm text-neutral-600 line-through">
                  {p.username}
                </li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
