"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Preferences } from "@/lib/types";
import { Chat, Logo, X } from "./Icons";
import ChatView from "./chat/ChatView";
import { useChat, type ChatResult } from "./chat/useChat";

export type { ChatResult };

/** Floating chat: a button that opens a panel. Used on every page except /chat. */
export default function ChatWidget({ prefs, onResult, initialOpen = false, prompt }: {
  prefs?: Preferences; onResult?: (r: ChatResult) => void; initialOpen?: boolean; prompt?: { text: string; nonce: number } | null;
}) {
  const [open, setOpen] = useState(initialOpen);
  const chat = useChat(prefs ?? {}, onResult);
  useEffect(() => { if (prefs) chat.setPrefs(prefs); }, [prefs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (prompt) { setOpen(true); chat.send(prompt.text); } }, [prompt?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) {
    return <button className="chat-fab" onClick={() => setOpen(true)}><span className="dot" /> <Chat /> שאלו את העוזר החכם</button>;
  }
  return (
    <section className="chat-panel" role="dialog" aria-label="צ׳אט עם העוזר החכם">
      <header className="chat-panel__head">
        <span className="chat-panel__avatar"><Logo /></span>
        <div><strong>העוזר של AutoMoto</strong><span><i className="online" /> זמין עכשיו · מבוסס AI</span></div>
        <Link href="/chat" className="chat-panel__expand" aria-label="פתיחה במסך מלא">מסך מלא</Link>
        <button className="chat-close chat-close--dark" onClick={() => setOpen(false)} aria-label="סגירת הצ׳אט"><X size={16} /> סגירה</button>
      </header>
      <ChatView turns={chat.turns} busy={chat.busy} onSend={chat.send} />
    </section>
  );
}
