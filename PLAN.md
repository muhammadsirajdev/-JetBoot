# SaaS Chatbot Platform — Architecture & Execution Plan

---

## 1. Refined Idea

A multi-tenant SaaS platform where business owners (clients) sign up, configure their organization, upload knowledge-base documents, and receive an embeddable widget to drop into their own website. Their end-users interact with the widget and can either talk to an AI chatbot (backed by a RAG pipeline on the client's documents) or switch to a live-chat session with one of the client's human team members — all within the same widget window.

### Key Actors

| Actor | Description |
|---|---|
| **Platform Admin** | Us — operates the infra, visible only internally |
| **Client (Business Owner)** | Creates an org account, uploads docs, invites team members, gets a widget |
| **Team Member** | Invited by the client, handles live-support chats |
| **End User** | Visitor on the client's website who interacts with the widget |

---

## 2. System Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                    CLIENT'S WEBSITE                          │
│   ┌──────────────────────────────────┐                       │
│   │  Embeddable Widget (iframe/JS)   │                       │
│   │  ┌────────────┬───────────────┐  │                       │
│   │  │ AI Chatbot │  Live Support │  │  (top bar toggle)     │
│   │  └─────┬──────┴───────┬───────┘  │                       │
│   └─────────┼─────────────┼──────────┘                       │
│             │             │ Socket.IO                        │
└─────────────┼─────────────┼────────────────────────────────--┘
              │ REST/HTTP    │
┌─────────────▼─────────────▼────────────────────────────────-─┐
│              NEXT.JS APP  (TypeScript)                        │
│                                                               │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐  │
│  │ Marketing + │  │  Admin Panel │  │   Widget API       │  │
│  │ Auth Pages  │  │  (per org)   │  │  (public routes)   │  │
│  └─────────────┘  └──────────────┘  └────────┬───────────┘  │
│                                              │               │
│  ┌────────────────────────────────────────────▼───────────┐  │
│  │                    API Routes (Next.js)                 │  │
│  │  /api/auth  /api/orgs  /api/docs  /api/chat  /api/live │  │
│  └──────┬─────────────────┬────────────────────┬──────────┘  │
│         │                 │                    │              │
│    Kafka Producer    Redis Client         Socket.IO          │
└─────────┼─────────────────┼────────────────────┼────────────┘
          │                 │                    │
┌─────────▼──────┐  ┌───────▼──────┐   ┌────────▼──────────┐
│  Kafka Broker  │  │    Redis     │   │   PostgreSQL DB    │
│  (file-upload  │  │  (question   │   │  (main data store) │
│   topic)       │  │   cache)     │   │  + pgvector ext.   │
└────────┬───────┘  └──────────────┘   └───────────────────-┘
         │
┌────────▼───────────────────────────────────────────────────-─┐
│              PYTHON RAG SERVICE                               │
│                                                               │
│  Kafka Consumer → Parse .txt → sentence-transformers embed   │
│  → store vectors in PostgreSQL (pgvector)                     │
│  → generate common Q&A → push to Redis                       │
│                                                               │
│  Exposes: POST /rag/query  (called internally by Next.js)    │
└───────────────────────────────────────────────────────────────┘
```

---

## 3. Tech Stack — How Each Piece Is Used

### Next.js + TypeScript
The single application that handles everything on the "web" side:
- **Marketing pages** — landing page, pricing, sign-up
- **Auth** — NextAuth.js or Clerk for multi-tenant sessions
- **Admin Panel** — client-facing dashboard (org setup, doc uploads, member invites, widget config, chat history)
- **API Routes** — all backend logic: org CRUD, Kafka producer for uploads, Redis reads for common questions, proxying RAG queries to Python service
- **Socket.IO server** — live chat between end-users and team members (can be embedded in the Next.js server via a custom server wrapper)
- **Widget endpoint** — serves the widget iframe at `/widget/[orgId]`, public, no auth required

### PostgreSQL (via pgvector)
Primary relational DB for:
- `organizations`, `users`, `team_members`, `documents`, `chat_sessions`, `messages`
- Stores document embeddings via `pgvector` extension — no separate vector DB needed, keeps the stack simple

### Kafka
Used for **async document processing** — the only async heavy operation in the system:
- **Producer** (Next.js): when a client uploads a `.txt` file, the API route stores the raw file in object storage or on disk, then publishes a `document.uploaded` event to Kafka with `{ orgId, docId, filePath }`
- **Consumer** (Python): reads the event, processes the file, creates embeddings, stores vectors, then generates common questions and pushes them to Redis

This decouples the upload UX from processing time. The client sees "processing…" state and gets notified when the document is ready.

### Redis
Used for **common question caching**:
- After the Python service processes a document for an org, it generates 5–10 FAQs using the LLM
- Stores them as `questions:{orgId}` → JSON array with TTL
- The widget loads these on open (`GET /api/widget/[orgId]/questions`) and displays them as quick-tap chips
- Also used for **chat session state** — tracking which team member is in which session to avoid duplicate assignments

### Python RAG Service (Separate Docker Container)
A lightweight FastAPI service:
- **Kafka consumer loop** — watches `document.uploaded`, processes files
- **Embedding** — `sentence-transformers` (`all-MiniLM-L6-v2`) runs locally, no API cost
- **Vector storage** — writes to PostgreSQL via `pgvector`
- **LLM for answers + Q generation** — calls OpenAI/Anthropic API (configurable)
- **Query endpoint** — `POST /rag/query { orgId, question }` → semantic search → context assembly → LLM → returns answer. Called by Next.js API routes, not directly by the public.

### Socket.IO
Handles **real-time live support**:
- End-user opens live-support tab → joins a room `org:{orgId}:queue`
- Available team members are in room `org:{orgId}:agents`
- Next.js server assigns the end-user to a team member → creates a private room `session:{sessionId}`
- Messages flow bidirectionally in that room
- Team member dashboard shows incoming queue and active chats
- Disconnect handling: if team member drops, end-user is re-queued or falls back to chatbot

### Docker Compose
Runs all infrastructure locally and in prod (with minor overrides):
- `postgres` (with pgvector extension)
- `redis`
- `zookeeper` + `kafka`
- `python-rag` service
- Optionally `nextjs` app (or run it separately in dev)

---

## 4. Data Model

```sql
-- Multi-tenancy anchor
organizations (
  id UUID PK,
  name TEXT,
  slug TEXT UNIQUE,          -- used in widget URL
  plan TEXT,
  widget_theme JSONB,        -- branding: colors, logo, bot name
  created_at TIMESTAMP
)

users (
  id UUID PK,
  org_id UUID FK → organizations,
  email TEXT UNIQUE,
  role ENUM('owner', 'member'),
  name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP
)

documents (
  id UUID PK,
  org_id UUID FK → organizations,
  filename TEXT,
  status ENUM('pending', 'processing', 'ready', 'failed'),
  uploaded_at TIMESTAMP
)

document_chunks (
  id UUID PK,
  doc_id UUID FK → documents,
  org_id UUID,               -- denormalized for fast vector search filtering
  content TEXT,
  embedding VECTOR(384),     -- sentence-transformers all-MiniLM-L6-v2 = 384 dims
  chunk_index INT
)

chat_sessions (
  id UUID PK,
  org_id UUID FK → organizations,
  session_type ENUM('bot', 'live'),
  end_user_identifier TEXT,  -- anonymous fingerprint or provided email
  assigned_member_id UUID FK → users NULL,
  started_at TIMESTAMP,
  ended_at TIMESTAMP NULL
)

messages (
  id UUID PK,
  session_id UUID FK → chat_sessions,
  sender_type ENUM('end_user', 'bot', 'member'),
  sender_id UUID NULL,
  content TEXT,
  created_at TIMESTAMP
)
```

---

## 5. Widget Design

The widget is a small JavaScript snippet the client drops into their site:

```html
<script src="https://yourplatform.com/widget.js" data-org="acme-corp"></script>
```

The JS snippet injects an `<iframe>` pointing to `https://yourplatform.com/widget/acme-corp`. The iframe is a Next.js page (`/app/widget/[slug]/page.tsx`) that:

1. Loads org branding from `/api/widget/[slug]/config`
2. Loads common questions from Redis via `/api/widget/[slug]/questions`
3. Has a **top tab bar**: `AI Assistant | Talk to Team`
4. **AI tab**: text input → `POST /api/widget/[slug]/chat` → calls Python RAG service → streams back answer
5. **Live tab**: opens Socket.IO connection → waits for agent → chat UI

The widget is fully self-contained — no client-side auth, just the org slug as the tenant identifier. Rate limiting on the widget API routes prevents abuse.

---

## 6. Kafka Event Schema

**Topic: `document.uploaded`**
```json
{
  "eventId": "uuid",
  "orgId": "uuid",
  "docId": "uuid",
  "filePath": "/uploads/org-id/filename.txt",
  "uploadedAt": "ISO8601"
}
```

**Topic: `document.processed`** (Python → Next.js, optional for status updates)
```json
{
  "eventId": "uuid",
  "orgId": "uuid",
  "docId": "uuid",
  "status": "ready" | "failed",
  "chunkCount": 42,
  "processedAt": "ISO8601"
}
```

---

## 7. Docker Compose Layout

```yaml
services:
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_DB: saas_chatbot
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: secret
    volumes:
      - pg_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  zookeeper:
    image: confluentinc/cp-zookeeper:7.6.0
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181

  kafka:
    image: confluentinc/cp-kafka:7.6.0
    depends_on: [zookeeper]
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
    ports:
      - "9092:9092"

  python-rag:
    build: ./rag-service
    depends_on: [kafka, postgres, redis]
    environment:
      DATABASE_URL: postgresql://postgres:secret@postgres:5432/saas_chatbot
      KAFKA_BOOTSTRAP_SERVERS: kafka:9092
      REDIS_URL: redis://redis:6379
      OPENAI_API_KEY: ${OPENAI_API_KEY}
    ports:
      - "8000:8000"
```

---

## 8. Project Folder Structure

```
web-final-project/
├── docker-compose.yml
├── .env.example
│
├── nextjs-app/                        # Next.js 14+ App Router
│   ├── app/
│   │   ├── (marketing)/               # Landing, pricing, about
│   │   │   └── page.tsx
│   │   ├── (auth)/                    # Sign up, sign in
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── dashboard/                 # Protected: client admin panel
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx               # Overview
│   │   │   ├── documents/page.tsx     # Upload + status
│   │   │   ├── members/page.tsx       # Invite team
│   │   │   ├── widget/page.tsx        # Widget config + embed code
│   │   │   └── support/page.tsx       # Team member live chat UI
│   │   ├── widget/
│   │   │   └── [slug]/page.tsx        # Public: embedded widget page
│   │   └── api/
│   │       ├── auth/[...nextauth]/
│   │       ├── orgs/
│   │       ├── documents/
│   │       │   ├── route.ts           # POST upload → Kafka
│   │       │   └── [id]/route.ts
│   │       ├── widget/
│   │       │   └── [slug]/
│   │       │       ├── config/route.ts
│   │       │       ├── questions/route.ts   # reads Redis
│   │       │       └── chat/route.ts        # calls python-rag
│   │       └── live/
│   │           └── [...]/route.ts
│   ├── lib/
│   │   ├── db.ts                      # Prisma client
│   │   ├── kafka.ts                   # KafkaJS producer
│   │   ├── redis.ts                   # ioredis client
│   │   └── socket.ts                  # Socket.IO server setup
│   ├── prisma/
│   │   └── schema.prisma
│   ├── server.ts                      # Custom Next.js server (for Socket.IO)
│   └── package.json
│
└── rag-service/                       # Python FastAPI
    ├── Dockerfile
    ├── requirements.txt
    ├── main.py                        # FastAPI app + lifespan
    ├── consumer.py                    # Kafka consumer loop
    ├── embedder.py                    # sentence-transformers wrapper
    ├── vector_store.py                # pgvector read/write
    ├── llm.py                         # OpenAI/Anthropic calls
    └── question_generator.py          # generate + push FAQs to Redis
```

---

## 9. Execution Plan

Each step is a shippable increment. Steps build on each other.

---

### Step 1 — Infrastructure Bootstrap
**What you build:** Docker Compose with all external services running locally. Verify connectivity.

- Write `docker-compose.yml` with postgres (pgvector image), redis, zookeeper, kafka
- Write `.env.example` with all required keys
- Write a small `scripts/healthcheck.sh` that pings all services
- Verify `pgvector` extension creates correctly (`CREATE EXTENSION vector;`)
- Verify Kafka topic creation works

**Deliverable:** `docker compose up` brings up a fully wired local environment.

---

### Step 2 — Next.js App Scaffold + Auth
**What you build:** Next.js app with multi-tenant auth. A logged-in client is always scoped to their org.

- Init Next.js 14 app router project with TypeScript and Tailwind
- Set up Prisma with the schema from section 4 (all tables except `document_chunks`)
- Implement auth using **NextAuth.js** with credentials + email providers
- On registration: create `organization` + owner `user` atomically
- Protect `/dashboard/*` routes — middleware checks session and org membership
- Build a minimal dashboard shell (sidebar nav, layout) — no content yet

**Deliverable:** A client can sign up, create an org, log in, and see an empty dashboard.

---

### Step 3 — Document Upload + Kafka Producer
**What you build:** Client uploads `.txt` files from the dashboard; uploads are queued to Kafka.

- Dashboard `/documents` page with a drag-drop file upload UI
- `POST /api/documents` route:
  - Validates file is `.txt`, size limit ~5MB
  - Saves file to local disk (`/uploads/[orgId]/[docId].txt`) — can swap to S3 later
  - Creates `documents` row with `status: 'pending'`
  - Publishes `document.uploaded` event to Kafka via KafkaJS
  - Returns `202 Accepted` with `docId`
- Documents list page polls `GET /api/documents` and shows processing status badges
- Create Kafka topic `document.uploaded` on startup

**Deliverable:** Upload a file → see it appear as "Processing" in the dashboard → Kafka message visible in logs.

---

### Step 4 — Python RAG Service: Consumer + Embeddings
**What you build:** The Python service consumes Kafka events, chunks files, embeds them, stores in pgvector.

- Set up FastAPI app with lifespan (starts Kafka consumer in background thread)
- Kafka consumer reads `document.uploaded` events
- Processing pipeline:
  1. Read `.txt` file from disk path in event
  2. Chunk text into ~400 token segments with 50 token overlap
  3. Embed each chunk with `sentence-transformers` (`all-MiniLM-L6-v2`)
  4. Batch-insert into `document_chunks` table via `asyncpg` or `psycopg2`
  5. Update `documents.status` to `'ready'` (or `'failed'` on error)
  6. Publish to `document.processed` topic (Next.js consumer updates UI)
- `POST /rag/query` endpoint:
  - Takes `{ orgId, question }`
  - Embeds question, does cosine similarity search in pgvector filtered by `org_id`
  - Returns top-k chunks as context
  - Calls LLM with context + question, returns answer

**Deliverable:** Upload a txt → Python service processes it → chunks visible in DB → `/rag/query` returns a relevant answer.

---

### Step 5 — Redis: Common Questions Generation
**What you build:** After processing a document, the Python service auto-generates FAQs and caches them in Redis.

- After embedding step completes, run `question_generator.py`:
  - Sample a few chunks from the newly processed document
  - Call LLM: *"Given this content, generate 7 common user questions with one-line answers"*
  - Parse structured output (JSON)
  - Merge with any existing questions for this org in Redis (`questions:{orgId}`)
  - Set TTL of 24h (regenerated whenever documents are re-uploaded)
- `GET /api/widget/[slug]/questions` Next.js route:
  - Looks up org by slug
  - Reads `questions:{orgId}` from Redis
  - Returns question chips for the widget to display

**Deliverable:** Upload a doc → Redis gets populated → hitting the questions API returns relevant FAQ chips.

---

### Step 6 — Widget: AI Chatbot Tab
**What you build:** The public embeddable widget page with the AI chat tab functional.

- Create `/app/widget/[slug]/page.tsx` — a self-contained React page (no nav, just the chat UI)
- `GET /api/widget/[slug]/config` returns org branding (name, colors, logo, bot name)
- Widget UI:
  - Top bar with two tabs: **AI Assistant** | **Talk to Team** (Talk to Team disabled for now)
  - Welcome message + common question chips from Redis
  - Chat input → `POST /api/widget/[slug]/chat` → proxies to Python `/rag/query` → streams back response
  - Shows bot avatar, typing indicator
- Embed snippet generation on dashboard widget page:
  ```html
  <script src="https://yourplatform.com/widget.js" data-org="your-slug"></script>
  ```
- Write `widget.js` (static file) that injects the iframe

**Deliverable:** Copy the embed snippet into any HTML file → see a functional AI chatbot that answers questions from uploaded documents.

---

### Step 7 — Socket.IO: Live Support Chat
**What you build:** Real-time live chat between end-users and team members.

- Set up a custom Next.js server (`server.ts`) that attaches Socket.IO to the HTTP server
- Socket.IO rooms design:
  - `org:{orgId}:queue` — end-users waiting
  - `org:{orgId}:agents` — online team members
  - `session:{sessionId}` — private chat room
- End-user flow (widget Live tab):
  - Connects, joins queue room, sees "Connecting to an agent…"
  - Server picks an available agent, creates `chat_sessions` row, emits `session.started` to both parties with `sessionId`
  - Both join private room, messages flow via `message.send` / `message.receive` events
  - Messages are persisted to `messages` table on each event
- Team member flow (dashboard `/support` page):
  - Connects, joins agents room, sees queue of waiting end-users
  - Can accept a chat → moves to private room
  - Can handle multiple concurrent sessions (shown as tabs)
- Disconnect handling: if agent disconnects, session is flagged, end-user gets a "re-connecting" notice

**Deliverable:** Two browser tabs — one is the widget, one is the team member dashboard — they can chat in real time.

---

### Step 8 — Team Member Management
**What you build:** Client can invite team members who can then log in and handle live chats.

- Dashboard `/members` page: invite by email (sends a magic-link or temporary password email via Resend/Nodemailer)
- `POST /api/orgs/members/invite` creates a pending user row and sends email
- Invited user clicks link → lands on `/accept-invite?token=...` → sets password → account created
- Members have `role: 'member'` — they can only access `/dashboard/support`, not doc management or widget config
- Middleware enforces role-based access

**Deliverable:** Owner invites a member → member accepts → member logs in and is visible in the agent pool for live chat.

---

### Step 9 — Admin Panel Polish + Widget Branding
**What you build:** Full admin panel UX, widget customization, chat history viewer.

- Widget branding config page: pick accent color, upload logo, set bot name, set welcome message → saved to `organizations.widget_theme`
- Widget reads theme on load and applies CSS custom properties
- Chat history page: paginated list of past `chat_sessions` with full `messages` transcript
- Document management: delete documents (also removes chunks from pgvector + invalidates Redis cache)
- Dashboard overview: stats (total chats, active sessions, docs processed, team members online)

**Deliverable:** A polished, production-feeling admin panel with all core features connected end-to-end.

---

### Step 10 — Hardening + Developer Experience
**What you build:** Make the system robust enough for a demo/portfolio submission.

- Rate limiting on widget API routes (`POST /api/widget/[slug]/chat`) — use Redis sliding window
- Input validation with `zod` on all API routes
- Error boundaries in all widget and dashboard pages
- `docker-compose.yml` includes Next.js app for a true one-command demo startup
- `.env.example` fully documented
- `README.md` with local setup instructions (3 commands to running)
- Basic logging in Python service (structured JSON logs)

**Deliverable:** `git clone → docker compose up → npm run dev` gives a fully working local system. Shareable demo URL via ngrok.

---

## 10. Open Decisions to Make Early

| Decision | Options | Recommendation |
|---|---|---|
| Auth library | NextAuth.js, Clerk, custom JWT | **NextAuth.js** — free, flexible, good Next.js integration |
| LLM provider | OpenAI, Anthropic, Groq | **OpenAI** (gpt-4o-mini for cost) — easy streaming, good JSON mode |
| File storage | Local disk, S3, Supabase Storage | **Local disk** for now — easy to swap to S3 later with one env var |
| ORM | Prisma, Drizzle, raw SQL | **Prisma** — TypeScript-first, good pgvector support via raw queries |
| UI component library | Shadcn/ui, Radix, MUI | **Shadcn/ui** — copy-paste, Tailwind-native, no bundle bloat |
| Email (invites) | Resend, Nodemailer + SMTP | **Resend** — best DX, generous free tier |

---

## Estimated Timeline (Solo Developer)

| Step | Estimated Time |
|---|---|
| Step 1 — Infrastructure | 0.5 day |
| Step 2 — Auth + Scaffold | 1.5 days |
| Step 3 — Document Upload + Kafka | 1 day |
| Step 4 — Python RAG Service | 2 days |
| Step 5 — Redis + Common Questions | 0.5 day |
| Step 6 — Widget AI Tab | 1.5 days |
| Step 7 — Socket.IO Live Chat | 2 days |
| Step 8 — Member Management | 1 day |
| Step 9 — Admin Panel Polish | 1.5 days |
| Step 10 — Hardening | 1 day |
| **Total** | **~13 days** |
