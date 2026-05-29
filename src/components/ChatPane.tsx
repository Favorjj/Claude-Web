import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Session, TimelineEvent } from "../types/app";

type Props = {
  session?: Session;
  projectName?: string;
  messages: ChatMessage[];
  status: string;
  events: TimelineEvent[];
  targetMessageId?: string;
  onSend: (prompt: string) => void;
  onStop: () => void;
};

export function ChatPane({
  session,
  projectName,
  messages,
  status,
  events,
  targetMessageId,
  onSend,
  onStop
}: Props) {
  const [prompt, setPrompt] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, events]);

  useEffect(() => {
    if (!targetMessageId) return;
    const target = document.getElementById(`message-${targetMessageId}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    target?.classList.add("message-focus");
    window.setTimeout(() => target?.classList.remove("message-focus"), 1200);
  }, [targetMessageId]);

  return (
    <main className="chat-pane">
      <header className="chat-header">
        <div>
          <p className="eyebrow">{projectName ?? "No project selected"}</p>
          <h2>{session?.title ?? "Select a chat"}</h2>
        </div>
        <div className="status-cluster">
          <span className={`status status-${status.replace(/[^a-z-]/g, "")}`}>{status}</span>
          {session && (
            <button className="ghost" onClick={onStop}>
              Stop
            </button>
          )}
        </div>
      </header>

      <div className="cli-strip">
        {events.slice(-5).map((event) => (
          <div key={event.id} className="cli-event">
            <strong>{formatCliStatus(event)}</strong>
            <span>{new Date(event.timestamp).toLocaleTimeString()}</span>
          </div>
        ))}
      </div>

      <div ref={scrollerRef} className="message-list">
        {messages.map((message) => (
          <article
            key={message.id}
            id={`message-${message.id}`}
            className={`message message-${message.role}`}
          >
            <header>
              <strong>{message.role === "user" ? "You" : "Claude"}</strong>
              <span>{new Date(message.createdAt).toLocaleTimeString()}</span>
            </header>
            <pre>{message.content}</pre>
          </article>
        ))}
      </div>

      <footer className="composer">
        <textarea
          placeholder="Ask Claude to inspect, explain, edit, or plan..."
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
        <button
          onClick={() => {
            if (!prompt.trim()) return;
            onSend(prompt);
            setPrompt("");
          }}
          disabled={!session}
        >
          Send
        </button>
      </footer>
    </main>
  );
}

function formatCliStatus(event: TimelineEvent) {
  const attempt = event.event.attempt;
  const maxRetries = event.event.max_retries;
  if (event.status === "retrying" && typeof attempt === "number" && typeof maxRetries === "number") {
    return `retrying ${attempt}/${maxRetries}`;
  }
  return event.status;
}
