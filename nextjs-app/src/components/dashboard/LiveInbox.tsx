"use client";

import { ArrowLeft, Power } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Message, type Sender } from "@/components/conversations/message";
import { Badge, Button, ButtonLink, EmptyState, StatusDot } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Composer } from "@/components/widget/parts";
import { cn } from "@/lib/cn";
import { formatTime, plural, visitorName } from "@/lib/format";

type ChatMessage = { id: string; sessionId: string; senderType: Sender; content: string; createdAt: string };
type LiveChat = { sessionId: string; identifier: string; visitorOnline: boolean; messages: ChatMessage[] };

const visitorMessages = (chat: LiveChat) => chat.messages.filter((m) => m.senderType === "END_USER").length;

export function LiveInbox() {
  const [wantOnline, setWantOnline] = useState(false);
  const [ready, setReady] = useState(false);
  const status = !wantOnline ? "offline" : ready ? "online" : "connecting";
  const [sessions, setSessions] = useState<Map<string, LiveChat>>(new Map());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // How many visitor messages had been seen when the agent last looked at each chat
  const [seen, setSeen] = useState<Record<string, number>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [ending, setEnding] = useState(false);
  const socketRef = useRef<import("socket.io-client").Socket | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // Connected only while this page is open, so chats never go to an agent who can't see them.
  useEffect(() => {
    if (!wantOnline) return;
    let cancelled = false;

    const update = (id: string, change: (s: LiveChat) => LiveChat) =>
      setSessions((prev) => {
        const s = prev.get(id);
        return s ? new Map(prev).set(id, change(s)) : prev;
      });

    import("socket.io-client").then(({ io }) => {
      if (cancelled) return;
      const socket = io({ path: "/api/socket", transports: ["websocket"] });
      socketRef.current = socket;

      // Also runs after every automatic reconnect. The server then sends open chats again.
      socket.on("connect", () => {
        setSessions(new Map());
        socket.emit("agent:join");
      });
      socket.on("disconnect", () => setReady(false));
      socket.on("agent:ready", () => setReady(true));
      socket.on("agent:denied", () => {
        setWantOnline(false);
        toast.error("Your login has expired. Sign in again to go online.");
      });

      socket.on("agent:assigned", (chat: LiveChat) => {
        setSessions((prev) => new Map(prev).set(chat.sessionId, chat));
      });
      socket.on("visitor:status", ({ sessionId, online }: { sessionId: string; online: boolean }) =>
        update(sessionId, (s) => ({ ...s, visitorOnline: online }))
      );
      socket.on("message:receive", (msg: ChatMessage) =>
        update(msg.sessionId, (s) =>
          s.messages.some((m) => m.id === msg.id) ? s : { ...s, messages: [...s.messages, msg] }
        )
      );
      socket.on("session:ended", ({ sessionId }: { sessionId: string }) => {
        setSessions((prev) => { const next = new Map(prev); next.delete(sessionId); return next; });
      });
    });

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
      setReady(false);
      setSessions(new Map());
      setSelectedId(null);
    };
  }, [wantOnline]);

  const chats = [...sessions.values()];
  // On wide screens the first chat opens by itself. On phones the list comes first.
  const active = selectedId ? sessions.get(selectedId) : undefined;
  const shown = active ?? chats[0];
  const unread = (chat: LiveChat) => (chat === shown ? 0 : visitorMessages(chat) - (seen[chat.sessionId] ?? 0));
  const waiting = chats.filter((c) => unread(c) > 0).length;

  useEffect(() => {
    document.title = `${waiting > 0 ? `(${waiting}) ` : ""}Inbox | JetBoot`;
  }, [waiting]);

  const messageCount = shown?.messages.length;
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [shown?.sessionId, messageCount]);

  function select(id: string | null) {
    if (shown) setSeen((prev) => ({ ...prev, [shown.sessionId]: visitorMessages(shown) }));
    setSelectedId(id);
  }

  function send(chat: LiveChat) {
    const content = drafts[chat.sessionId]?.trim();
    if (!content || status !== "online") return;
    socketRef.current?.emit("message:send", { sessionId: chat.sessionId, content });
    setDrafts((prev) => ({ ...prev, [chat.sessionId]: "" }));
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-4">
          <h1 className="text-heading font-semibold">Inbox</h1>
          <span role="status">
            {status === "online" ? <StatusDot tone="good">Online, new chats come to you</StatusDot>
              : status === "connecting" ? <StatusDot tone="warn">Connecting…</StatusDot>
              : <StatusDot tone="neutral">Offline</StatusDot>}
          </span>
        </div>
        <Button variant={status === "offline" ? "primary" : "secondary"} size="sm" onClick={() => setWantOnline(!wantOnline)}>
          <Power size={14} aria-hidden /> {status === "offline" ? "Go online" : "Go offline"}
        </Button>
      </header>

      {status === "offline" ? (
        <div className="grid flex-1 place-items-center">
          <EmptyState title="You're offline" action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => setWantOnline(true)}>Go online</Button>
              <ButtonLink href="/dashboard/chats?type=LIVE">See past team chats</ButtonLink>
            </div>
          }>
            Visitors who ask for a person wait until someone is online. Keep this page open while you&rsquo;re working: leaving it takes you offline.
          </EmptyState>
        </div>
      ) : !shown ? (
        <div className="grid flex-1 place-items-center">
          <EmptyState title="No one is waiting">New chats open here by themselves. You can talk to one visitor at a time.</EmptyState>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <nav aria-label="Open chats" className={cn("w-full shrink-0 overflow-y-auto border-line md:block md:w-72 md:border-r", active && "hidden")}>
            <p className="px-5 py-3 text-control text-muted">{plural(chats.length, "open chat")}</p>
            <ul>
              {chats.map((chat) => {
                const last = chat.messages.at(-1);
                const count = unread(chat);
                const current = chat === shown;
                return (
                  <li key={chat.sessionId}>
                    <button
                      type="button"
                      onClick={() => select(chat.sessionId)}
                      aria-current={current || undefined}
                      className={cn("block w-full border-l-2 px-4.5 py-3 text-left transition-colors", current ? "border-team bg-canvas" : "border-transparent hover:bg-canvas")}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn("truncate", count > 0 ? "font-semibold" : "font-medium")}>{visitorName(chat.identifier)}</span>
                        {count > 0 ? <Badge tone="team">{count} new</Badge> : last && <span className="text-xs text-faint">{formatTime(last.createdAt)}</span>}
                      </span>
                      <span className="mt-0.5 block truncate text-control text-muted">
                        {last ? `${last.senderType === "MEMBER" ? "You: " : ""}${last.content}` : "Connected, hasn't written yet"}
                      </span>
                      {!chat.visitorOnline && <span className="text-xs text-warn-ink">Away</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <section aria-label={`Chat with ${visitorName(shown.identifier)}`} className={cn("min-w-0 flex-1 flex-col md:flex", active ? "flex" : "hidden")}>
            <div className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-2.5 sm:px-6">
              <Button variant="ghost" size="icon" aria-label="Back to open chats" className="md:hidden" onClick={() => select(null)}>
                <ArrowLeft size={16} aria-hidden />
              </Button>
              <h2 className="min-w-0 flex-1 truncate font-semibold">{visitorName(shown.identifier)}</h2>
              <Button size="sm" onClick={() => setEnding(true)}>End chat</Button>
            </div>
            <div ref={scroller} aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
              {shown.messages.length === 0 && <p className="text-center text-control text-muted">The visitor is connected. Say hello, or wait for them to write.</p>}
              {shown.messages.map((m) => (
                <Message key={m.id} sender={m.senderType} name={m.senderType === "END_USER" ? visitorName(shown.identifier) : "Team"} time={formatTime(m.createdAt)}>
                  {m.content}
                </Message>
              ))}
            </div>
            <div className="shrink-0 space-y-2 px-4 pb-4 sm:px-6">
              {!shown.visitorOnline && <p role="status" className="text-control text-warn-ink">Visitor is away. They&rsquo;ll see your reply if they come back to this chat.</p>}
              <Composer
                key={shown.sessionId}
                value={drafts[shown.sessionId] ?? ""}
                onChange={(value) => setDrafts((prev) => ({ ...prev, [shown.sessionId]: value }))}
                onSend={() => send(shown)}
                placeholder="Reply to the visitor"
                disabled={status !== "online"}
              />
              <p className="hidden text-xs text-faint sm:block">Enter to send, Shift + Enter for a new line</p>
            </div>
          </section>

          <aside aria-label="Visitor details" className="hidden w-64 shrink-0 overflow-y-auto border-l border-line p-5 xl:block">
            <h2 className="font-semibold">Visitor</h2>
            <dl className="mt-3 space-y-3 text-control">
              <div><dt className="text-faint">Connection</dt><dd>{shown.visitorOnline ? <StatusDot tone="good">In the chat</StatusDot> : <StatusDot tone="warn">Away</StatusDot>}</dd></div>
              <div><dt className="text-faint">First message</dt><dd>{shown.messages[0] ? formatTime(shown.messages[0].createdAt) : "None yet"}</dd></div>
              <div><dt className="text-faint">Messages</dt><dd>{visitorMessages(shown)} from visitor, {shown.messages.length - visitorMessages(shown)} from team</dd></div>
              <div><dt className="text-faint">Visitor ID</dt><dd className="break-all">{shown.identifier}</dd></div>
            </dl>
            <p className="mt-5 border-t border-line pt-4 text-control text-muted">Visitors don&rsquo;t sign in, so ask for a name or order number if you need one.</p>
          </aside>
        </div>
      )}

      {ending && shown && (
        <ConfirmDialog
          title={`End chat with ${visitorName(shown.identifier)}?`}
          confirmLabel="End chat"
          onClose={() => setEnding(false)}
          onConfirm={() => { socketRef.current?.emit("session:end", { sessionId: shown.sessionId }); setEnding(false); }}
        >
          The visitor can&rsquo;t reply to it anymore. The transcript stays in Conversations.
        </ConfirmDialog>
      )}
    </div>
  );
}
