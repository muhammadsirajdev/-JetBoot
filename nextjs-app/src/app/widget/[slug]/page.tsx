"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { Bubble, Composer, SuggestedQuestion, Typing, WidgetHeader } from "@/components/widget/parts";
import { cn } from "@/lib/cn";
import { readableOn } from "@/lib/color";

type Config = {
  orgId: string;
  orgName: string;
  botName: string;
  accentColor: string;
  welcomeMessage: string;
};

type Question = { question: string; answer: string };

type Message = {
  id: string;
  role: "user" | "bot";
  content: string;
  /** Set when the question got no answer and can be asked again. */
  retry?: string;
};

type Tab = "bot" | "live";

// The browser may block storage inside an embedded iframe. Chat still works, without rejoining.
function loadSessionId(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveSessionId(key: string, id: string | null) {
  try {
    if (id) localStorage.setItem(key, id);
    else localStorage.removeItem(key);
  } catch {}
}

export default function WidgetPage() {
  const { slug } = useParams<{ slug: string }>();
  const [config, setConfig] = useState<Config | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("bot");
  const botStorageKey = `chitchat:${slug}:bot`;
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/widget/${slug}/config`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((cfg: Config) => {
        setConfig(cfg);
        // Keeps anything already restored or sent after the welcome message.
        setMessages((prev) => [{ id: "welcome", role: "bot", content: cfg.welcomeMessage }, ...prev]);
      })
      .catch(() => setUnavailable(true));
    const saved = loadSessionId(botStorageKey);
    if (saved) {
      fetch(`/api/widget/${slug}/chat?sessionId=${encodeURIComponent(saved)}`)
        .then((r) => r.json())
        .then((data: { messages: Message[] | null }) => {
          if (data.messages) setMessages((prev) => [...prev, ...data.messages!]);
          else saveSessionId(botStorageKey, null);
        })
        .catch(() => {});
    }
    fetch(`/api/widget/${slug}/questions`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setQuestions)
      .catch(() => {});
  }, [slug, botStorageKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    if (!text.trim() || loading) return;
    setInput("");
    setMessages((prev) => [...prev.filter((m) => !m.retry), { id: crypto.randomUUID(), role: "user", content: text }]);
    setLoading(true);

    let reply: Pick<Message, "content" | "retry">;
    try {
      const res = await fetch(`/api/widget/${slug}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, sessionId: loadSessionId(botStorageKey) ?? undefined }),
      });
      const data = await res.json();
      if (data.sessionId) saveSessionId(botStorageKey, data.sessionId);
      reply = data.answer
        ? { content: data.answer }
        : {
            content: res.status === 429 ? "You're sending questions quickly. Wait a minute and try again." : "The assistant can't answer right now. Try again, or talk to the team.",
            retry: text,
          };
    } catch {
      reply = { content: "Connection lost. Check your internet and try again.", retry: text };
    }

    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "bot", ...reply }]);
    setLoading(false);
  }

  function askAgain(failed: Message) {
    // The question is added again by send(), so drop the first copy.
    setMessages((prev) => {
      const i = prev.findIndex((m) => m.id === failed.id);
      return prev.filter((_, index) => index !== i && index !== i - 1);
    });
    send(failed.retry!);
  }

  if (!config) {
    return (
      <div className="force-light flex h-dvh items-center justify-center bg-surface px-6 text-center text-muted">
        <p role="status">{unavailable ? "This chat isn't available right now." : "Loading chat…"}</p>
      </div>
    );
  }

  const accent = config.accentColor;
  const tabs: { id: Tab; label: string }[] = [
    { id: "bot", label: "AI assistant" },
    { id: "live", label: "Talk to the team" },
  ];

  return (
    <div className="force-light flex h-dvh flex-col bg-surface text-sm text-ink">
      <WidgetHeader botName={config.botName} orgName={config.orgName} accent={accent} />

      <div role="tablist" aria-label="Who to talk to" className="flex shrink-0 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn("-mb-px flex-1 border-b-2 py-2.5 text-control font-medium transition-colors", tab === t.id ? "border-ink text-ink" : "border-transparent text-faint hover:text-ink")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "bot" ? (
        <>
          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {messages.map((msg) => (
              <div key={msg.id}>
                <Bubble from={msg.role === "user" ? "me" : "them"} accent={accent}>{msg.content}</Bubble>
                {msg.retry && (
                  <button type="button" onClick={() => askAgain(msg)} disabled={loading} className="mt-1 text-control font-medium underline underline-offset-4">Ask again</button>
                )}
              </div>
            ))}
            {loading && <Typing label="Writing an answer" />}

            {messages.length === 1 && questions.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-faint">People often ask</p>
                {questions.slice(0, 5).map((q) => (
                  <SuggestedQuestion
                    key={q.question}
                    onClick={() => {
                      fetch(`/api/widget/${slug}/question-click`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ question: q.question }),
                      }).catch(() => {});
                      send(q.question);
                    }}
                  >
                    {q.question}
                  </SuggestedQuestion>
                ))}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="shrink-0 px-3 pb-3">
            <Composer value={input} onChange={setInput} onSend={() => send(input.trim())} placeholder="Ask a question" disabled={loading} accent={accent} />
          </div>
        </>
      ) : (
        <LiveTab accentColor={accent} orgId={config.orgId} slug={slug} />
      )}
    </div>
  );
}

type LiveMessage = { id: string; senderType: string; content: string };

function LiveTab({ accentColor, orgId, slug }: { accentColor: string; orgId: string; slug: string }) {
  const storageKey = `chitchat:${slug}:live`;
  // Set while the visitor wants to be in a chat. A saved session is rejoined right away.
  const [active, setActive] = useState(() => loadSessionId(storageKey) !== null);
  const [phase, setPhase] = useState<"connecting" | "queued" | "chatting" | "ended">("connecting");
  const [online, setOnline] = useState(false);
  const [agentOnline, setAgentOnline] = useState(true);
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const socketRef = useRef<import("socket.io-client").Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Closing the tab only disconnects. The chat stays open on the server for a rejoin.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    import("socket.io-client").then(({ io }) => {
      if (cancelled) return;
      const socket = io({ path: "/api/socket", transports: ["websocket"] });
      socketRef.current = socket;

      // Also runs after every automatic reconnect.
      socket.on("connect", () => {
        const saved = loadSessionId(storageKey);
        if (saved) socket.emit("user:rejoin", { orgId, sessionId: saved });
        else socket.emit("user:join", { orgId, identifier: `widget-${Date.now()}` });
      });
      socket.on("disconnect", () => setOnline(false));

      socket.on("user:queued", () => setPhase("queued"));
      socket.on("user:connected", (chat: { sessionId: string; messages: LiveMessage[]; agentOnline: boolean }) => {
        saveSessionId(storageKey, chat.sessionId);
        setSessionId(chat.sessionId);
        setMessages(chat.messages);
        setAgentOnline(chat.agentOnline);
        setOnline(true);
        setPhase("chatting");
      });
      socket.on("agent:status", (s: { online: boolean }) => setAgentOnline(s.online));
      socket.on("message:receive", (msg: LiveMessage) => {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      });

      const close = () => {
        saveSessionId(storageKey, null);
        setPhase("ended");
        setActive(false);
      };
      socket.on("session:ended", close);
      socket.on("user:expired", close);
    });

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [active, orgId, storageKey]);

  function startChat() {
    setMessages([]);
    setPhase("connecting");
    setActive(true);
  }

  function sendMessage() {
    if (!input.trim() || !sessionId || !online) return;
    socketRef.current?.emit("message:send", { sessionId, content: input.trim() });
    setInput("");
  }

  if (!active) {
    const ended = phase === "ended";
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <p className="text-heading font-semibold">{ended ? "This chat has ended" : "Talk to a person"}</p>
        <p className="mt-1 max-w-[36ch] text-muted">
          {ended ? "You can start another one whenever you need to." : "Someone from the team will answer you here. If everyone is busy, you'll wait in line."}
        </p>
        <button
          type="button"
          onClick={startChat}
          className="mt-5 h-9 rounded-md px-4 font-medium"
          style={{ background: accentColor, color: readableOn(accentColor) }}
        >
          {ended ? "Start new chat" : "Start live chat"}
        </button>
      </div>
    );
  }

  if (phase !== "chatting") {
    return (
      <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        <Typing label="" />
        <p className="font-medium">{phase === "queued" ? "Waiting for someone to join" : "Connecting…"}</p>
        {phase === "queued" && <p className="max-w-[36ch] text-muted">Keep this chat open. It starts as soon as a team member is free.</p>}
      </div>
    );
  }

  const notice = !online
    ? "Connection lost. Reconnecting…"
    : !agentOnline
      ? "The team member lost connection. Your chat is saved, so please wait."
      : "You're talking to a team member";

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-2">
        <p role="status" className="text-xs text-muted">{notice}</p>
        <button
          type="button"
          onClick={() => socketRef.current?.emit("session:end", { sessionId })}
          disabled={!online}
          className="text-control font-medium whitespace-nowrap underline-offset-4 hover:underline disabled:opacity-40"
        >
          End chat
        </button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.map((msg) => (
          <Bubble key={msg.id} from={msg.senderType === "END_USER" ? "me" : "them"} accent={accentColor}>{msg.content}</Bubble>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="shrink-0 px-3 pb-3">
        <Composer value={input} onChange={setInput} onSend={sendMessage} placeholder="Type a message" disabled={!online} accent={accentColor} />
      </div>
    </>
  );
}
