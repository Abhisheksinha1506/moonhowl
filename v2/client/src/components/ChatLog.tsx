import { useEffect, useRef } from "react";
import type { ChatItem, ChatMessage } from "../types";

export function ChatLog({
  items,
  className = "",
}: {
  items: ChatItem[];
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 80) {
      el.scrollTop = el.scrollHeight;
    }
  }, [items.length]);

  return (
    <div ref={ref} className={`overflow-y-auto ${className}`}>
      <ul className="space-y-1 p-2">
        {items.map(item => (
          <li
            key={item.id}
            className="text-sm leading-relaxed"
            style={
              item.backgroundColor ? { backgroundColor: item.backgroundColor } : undefined
            }
          >
            {item.msg.map((phrase, i) => (
              <span
                key={i}
                style={{
                  color: phrase.color || "#cecece",
                  backgroundColor: phrase.backgroundColor,
                  fontStyle: phrase.italic ? "italic" : undefined,
                }}
              >
                {phrase.text}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Displays the head of a banner queue for ~2.5s, then calls onExpire so the
// parent can shift the queue.
export function Banner({
  banners,
  onExpire,
}: {
  banners: ChatMessage[];
  onExpire: () => void;
}) {
  const current = banners[0];
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(onExpire, 2500);
    return () => clearTimeout(t);
  }, [current, onExpire]);

  if (!current) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center">
      <div className="rounded bg-black/70 px-4 py-1 text-lg font-semibold tracking-wide">
        {current.map((p, i) => (
          <span key={i} style={{ color: p.color || "#fff" }}>
            {p.text}
          </span>
        ))}
      </div>
    </div>
  );
}
