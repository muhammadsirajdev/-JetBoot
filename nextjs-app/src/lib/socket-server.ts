import { Server as HttpServer } from "http";
import { jwtVerify } from "jose";
import { Server as SocketIOServer, Socket } from "socket.io";
import { REJOIN_WINDOW_MS } from "@/lib/chat-config";
import { db } from "@/lib/db";

let io: SocketIOServer | null = null;

type LiveSession = {
  id: string;
  orgId: string;
  identifier: string;
  agentSocketId: string | null; // null while no agent is connected
  visitorSocketIds: Set<string>; // empty while the visitor is away
  visitorLeftAt: Date | null;
  closeTimer: NodeJS.Timeout | null; // runs while the visitor is away
};

// socketId → every online agent
const agents = new Map<string, { orgId: string; userId: string }>();
// agents being connected to a new chat that isn't in liveSessions yet
const reservedAgents = new Set<string>();
// visitors waiting for their first agent, oldest first
let waiting: { socketId: string; orgId: string; identifier: string }[] = [];
// sessionId → open live chat, including those where someone is temporarily away
const liveSessions = new Map<string, LiveSession>();

const room = (sessionId: string) => `session:${sessionId}`;

/** Reads the logged-in dashboard user from the socket's session cookie. */
async function getAgent(socket: Socket) {
  const token = socket.handshake.headers.cookie?.match(/(?:^|;\s*)session=([^;]+)/)?.[1];
  if (!token) return null;
  try {
    const secret = new TextEncoder().encode(process.env.NEXTAUTH_SECRET ?? "dev-secret");
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return { orgId: payload.orgId as string, userId: payload.userId as string };
  } catch {
    return null;
  }
}

function getMessages(sessionId: string) {
  return db.message.findMany({ where: { sessionId }, orderBy: { createdAt: "asc" } });
}

// ── Session lifecycle ──────────────────────────────────────────

/** Closes the chat unless the visitor returns within the rejoin window. */
function startCloseTimer(session: LiveSession) {
  session.visitorLeftAt = new Date();
  session.closeTimer = setTimeout(() => {
    endSession(session, "Visitor left", session.visitorLeftAt!).catch((err) =>
      console.error("[socket] failed to close session:", err)
    );
  }, REJOIN_WINDOW_MS);
}

async function endSession(session: LiveSession, reason: string, endedAt = new Date()) {
  if (!liveSessions.delete(session.id)) return;
  if (session.closeTimer) clearTimeout(session.closeTimer);

  io!.to(room(session.id)).emit("session:ended", { sessionId: session.id, reason });
  io!.in(room(session.id)).socketsLeave(room(session.id));

  await db.chatSession.update({ where: { id: session.id }, data: { endedAt } });
  await assignAgents(session.orgId); // the agent may be free for the next visitor
}

/** Reloads open chats after a server restart, so both sides can rejoin them. */
async function restoreSessions() {
  const open = await db.chatSession.findMany({
    where: { sessionType: "LIVE", endedAt: null },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  for (const s of open) {
    const lastActivity = s.messages[0]?.createdAt ?? s.startedAt;
    if (Date.now() - lastActivity.getTime() > REJOIN_WINDOW_MS) {
      await db.chatSession.update({ where: { id: s.id }, data: { endedAt: lastActivity } });
      continue;
    }
    const session: LiveSession = {
      id: s.id,
      orgId: s.orgId,
      identifier: s.endUserIdentifier,
      agentSocketId: null,
      visitorSocketIds: new Set(),
      visitorLeftAt: null,
      closeTimer: null,
    };
    liveSessions.set(s.id, session);
    startCloseTimer(session);
  }
}

// ── Matching agents and visitors ───────────────────────────────

/** An agent handles one present visitor at a time. Chats with an absent visitor don't count. */
function findFreeAgent(orgId: string) {
  const busy = new Set(reservedAgents);
  for (const s of liveSessions.values()) {
    if (s.agentSocketId && s.visitorSocketIds.size > 0) busy.add(s.agentSocketId);
  }
  return [...agents].find(([id, agent]) => agent.orgId === orgId && !busy.has(id))?.[0];
}

async function attachAgent(session: LiveSession, agentSocketId: string) {
  session.agentSocketId = agentSocketId; // set before any await, so it can't be matched twice

  const [messages] = await Promise.all([
    getMessages(session.id),
    db.chatSession.update({
      where: { id: session.id },
      data: { assignedMemberId: agents.get(agentSocketId)?.userId },
    }),
  ]);

  // Someone may have left while the messages were loading.
  const agentSocket = io!.sockets.sockets.get(agentSocketId);
  if (!agentSocket || session.agentSocketId !== agentSocketId || !liveSessions.has(session.id)) return;

  agentSocket.join(room(session.id));
  agentSocket.emit("agent:assigned", {
    sessionId: session.id,
    identifier: session.identifier,
    visitorOnline: session.visitorSocketIds.size > 0,
    messages,
  });
  io!.to(room(session.id)).emit("agent:status", { online: true });
}

/** Gives open chats without an agent, then waiting visitors, to the organization's agents. */
async function assignAgents(orgId: string) {
  const orphans = [...liveSessions.values()].filter((s) => s.orgId === orgId && !s.agentSocketId);

  for (const session of orphans) {
    const agentSocketId =
      session.visitorSocketIds.size > 0
        ? findFreeAgent(orgId)
        : [...agents].find(([, agent]) => agent.orgId === orgId)?.[0];
    if (agentSocketId && !session.agentSocketId) await attachAgent(session, agentSocketId);
  }

  for (;;) {
    const agentSocketId = findFreeAgent(orgId);
    const visitor = waiting.find((w) => w.orgId === orgId);
    if (!agentSocketId || !visitor) return;

    // Reserve both before any await, so they can't be matched twice.
    reservedAgents.add(agentSocketId);
    waiting = waiting.filter((w) => w !== visitor);
    try {
      await startSession(agentSocketId, visitor);
    } catch (err) {
      console.error("[socket] failed to start session:", err);
      io!.sockets.sockets.get(visitor.socketId)?.disconnect();
    } finally {
      reservedAgents.delete(agentSocketId);
    }
  }
}

async function startSession(
  agentSocketId: string,
  visitor: { socketId: string; orgId: string; identifier: string }
) {
  const { orgId, identifier } = visitor;
  const { id } = await db.chatSession.create({
    data: { orgId, sessionType: "LIVE", endUserIdentifier: identifier },
  });
  const session: LiveSession = {
    id,
    orgId,
    identifier,
    agentSocketId: null,
    visitorSocketIds: new Set(),
    visitorLeftAt: null,
    closeTimer: null,
  };
  liveSessions.set(id, session);

  const visitorSocket = io!.sockets.sockets.get(visitor.socketId);
  if (!visitorSocket) {
    await endSession(session, "Visitor left");
    return;
  }
  session.visitorSocketIds.add(visitor.socketId);
  visitorSocket.join(room(id));
  visitorSocket.emit("user:connected", { sessionId: id, messages: [], agentOnline: true });

  if (agents.has(agentSocketId)) await attachAgent(session, agentSocketId);
  else io!.to(room(id)).emit("agent:status", { online: false });
  console.log(`[socket] session ${id} started`);
}

// ── Socket events ──────────────────────────────────────────────

export function initSocketServer(httpServer: HttpServer) {
  if (io) return io;

  io = new SocketIOServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
    path: "/api/socket",
  });

  const restored = restoreSessions().catch((err) =>
    console.error("[socket] failed to restore sessions:", err)
  );

  io.on("connection", (socket: Socket) => {
    /** Registers a handler whose errors are logged instead of crashing the server. */
    const on = <T>(event: string, handler: (payload: T) => Promise<void>) => {
      socket.on(event, (payload: T) => {
        handler(payload).catch((err) => console.error(`[socket] ${event} failed:`, err));
      });
    };

    const isParticipant = (s: LiveSession) =>
      s.agentSocketId === socket.id || s.visitorSocketIds.has(socket.id);

    // ── Agent goes online ────────────────────────────────────
    on("agent:join", async () => {
      await restored;
      const agent = await getAgent(socket);
      if (!agent) {
        socket.emit("agent:denied");
        return;
      }
      if (!socket.connected) return;
      agents.set(socket.id, agent);
      socket.emit("agent:ready");
      console.log(`[socket] agent joined org ${agent.orgId}`);
      await assignAgents(agent.orgId);
    });

    // ── Visitor asks for a new live chat ─────────────────────
    on("user:join", async ({ orgId, identifier }: { orgId: string; identifier: string }) => {
      waiting.push({ socketId: socket.id, orgId, identifier });
      await assignAgents(orgId);
      if (waiting.some((w) => w.socketId === socket.id)) socket.emit("user:queued");
    });

    // ── Visitor returns to an open chat ──────────────────────
    on("user:rejoin", async ({ orgId, sessionId }: { orgId: string; sessionId: string }) => {
      await restored;
      const session = liveSessions.get(sessionId);
      if (!session || session.orgId !== orgId) {
        socket.emit("user:expired");
        return;
      }
      if (!socket.connected) return;

      if (session.closeTimer) clearTimeout(session.closeTimer);
      session.closeTimer = null;
      session.visitorLeftAt = null;
      session.visitorSocketIds.add(socket.id);

      const messages = await getMessages(sessionId);
      socket.join(room(sessionId));
      socket.emit("user:connected", {
        sessionId,
        messages,
        agentOnline: session.agentSocketId !== null,
      });
      io!.to(room(sessionId)).emit("visitor:status", { sessionId, online: true });
      await assignAgents(orgId);
    });

    // ── Message in a session ─────────────────────────────────
    on("message:send", async ({ sessionId, content }: { sessionId: string; content: string }) => {
      const session = liveSessions.get(sessionId);
      if (!session || !isParticipant(session)) return;

      const senderType = session.agentSocketId === socket.id ? "MEMBER" : "END_USER";
      const message = await db.message.create({
        data: { sessionId, senderType, senderId: agents.get(socket.id)?.userId, content },
      });
      io!.to(room(sessionId)).emit("message:receive", message);
    });

    // ── Either side ends the chat ────────────────────────────
    on("session:end", async ({ sessionId }: { sessionId: string }) => {
      const session = liveSessions.get(sessionId);
      if (session && isParticipant(session)) await endSession(session, "Chat ended");
    });

    // ── Disconnect: the chat stays open for a rejoin ─────────
    on("disconnect", async () => {
      const agent = agents.get(socket.id);
      agents.delete(socket.id);
      waiting = waiting.filter((w) => w.socketId !== socket.id);

      const orgIds = new Set<string>();
      for (const session of liveSessions.values()) {
        if (session.agentSocketId === socket.id) {
          session.agentSocketId = null;
          io!.to(room(session.id)).emit("agent:status", { online: false });
          orgIds.add(session.orgId);
        }
        if (session.visitorSocketIds.delete(socket.id) && session.visitorSocketIds.size === 0) {
          startCloseTimer(session);
          io!.to(room(session.id)).emit("visitor:status", { sessionId: session.id, online: false });
          orgIds.add(session.orgId);
        }
      }
      if (agent) orgIds.add(agent.orgId);
      for (const orgId of orgIds) await assignAgents(orgId);
    });
  });

  return io;
}
