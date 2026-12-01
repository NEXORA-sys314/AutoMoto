"use client";
import Link from "next/link";
import { Chat } from "./Icons";

/** Floating button that opens the assistant docked beside the search results. */
export default function ChatWidget() {
  return <Link href="/search?chat=1" className="chat-fab"><span className="dot" /> <Chat /> שאלו את העוזר החכם</Link>;
}
