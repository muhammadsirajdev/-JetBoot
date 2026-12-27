import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { Kafka } from "kafkajs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

const KB_TEXT = `
Acme Support Bot – Knowledge Base
===================================

## Products

AcmeBot 3000 Lite
- Price: $99/month
- Features: AI chat, up to 3 knowledge-base documents, 1,000 conversations/month
- Best for: Small businesses and solo operators

AcmeBot 3000 Pro
- Price: $499/month
- Features: AI chat + live agent handoff, unlimited documents, 50,000 conversations/month, widget branding
- Best for: Growing businesses that need human escalation

AcmeBot 3000 Enterprise
- Price: Contact sales
- Features: Everything in Pro, SSO, SLA, dedicated support, custom integrations
- Best for: Large organisations

## Free Trial
All plans include a 14-day free trial. No credit card required to start.

## Billing
We bill monthly by default. Annual plans get a 20% discount.
Invoices are sent to the owner email on the 1st of each month.
Accepted payment methods: Visa, Mastercard, AMEX, PayPal.

## Cancellation
You can cancel any time from the billing settings in your dashboard.
Your plan remains active until the end of the current billing period.
No refunds are issued for partial months.

## Support Channels
- AI chat: Available 24/7 via the widget
- Live chat: Available Monday–Friday, 9am–6pm EST
- Email: support@acmecorp.example.com
- Response time: < 4 hours on weekdays, < 24 hours on weekends

## Integrations
AcmeBot integrates with Slack, Intercom, Zapier, and any website via an HTML embed snippet.
Webhooks are available on the Pro and Enterprise plans.

## Security
All data is encrypted at rest (AES-256) and in transit (TLS 1.3).
We are SOC 2 Type II certified.
GDPR-compliant. Data residency options available on Enterprise.

## Refund Policy
Refunds are only available within 48 hours of the first charge on a new account.
To request a refund, email billing@acmecorp.example.com with your account email.
`.trim();

async function main() {
  console.log("🌱 Seeding database...\n");

  // Clean up existing seed data
  await db.organization.deleteMany({ where: { slug: "acme-corp" } });

  const ownerHash = await bcrypt.hash("admin123", 12);
  const agentHash = await bcrypt.hash("agent123", 12);

  // Create org + owner atomically
  const org = await db.organization.create({
    data: {
      name: "Acme Corp",
      slug: "acme-corp",
      widgetTheme: {
        botName: "AcmeBot",
        accentColor: "#6366f1",
        welcomeMessage: "Hi! I'm AcmeBot. Ask me anything about our products or pricing.",
      },
      users: {
        create: [
          { name: "Admin User", email: "admin@acme.com", password: ownerHash, role: "OWNER" },
          { name: "Support Agent", email: "agent@acme.com", password: agentHash, role: "MEMBER" },
        ],
      },
    },
  });

  console.log(`✅ Organization: "${org.name}" (slug: ${org.slug})`);
  console.log(`   Owner:  admin@acme.com  / admin123`);
  console.log(`   Agent:  agent@acme.com  / agent123\n`);

  // Write sample knowledge-base file to disk
  const docId = crypto.randomUUID();
  const uploadDir = join(process.cwd(), "uploads", org.id);
  mkdirSync(uploadDir, { recursive: true });
  const filePath = join(uploadDir, `${docId}.txt`);
  writeFileSync(filePath, KB_TEXT, "utf8");

  // Create document record
  const doc = await db.document.create({
    data: {
      id: docId,
      orgId: org.id,
      filename: "acme-knowledge-base.txt",
      filePath,
      status: "PENDING",
    },
  });

  console.log(`✅ Document: "${doc.filename}" created (status: PENDING)`);

  // Publish Kafka event to trigger RAG processing
  const kafka = new Kafka({
    clientId: "seed-script",
    brokers: [(process.env.KAFKA_BOOTSTRAP_SERVERS ?? "localhost:9092")],
  });
  const producer = kafka.producer();

  try {
    await producer.connect();
    await producer.send({
      topic: "document.uploaded",
      messages: [{ value: JSON.stringify({ docId: doc.id, orgId: org.id, filePath }) }],
    });
    await producer.disconnect();
    console.log(`✅ Kafka event published → document will be processed by RAG service\n`);
  } catch {
    console.warn(`⚠️  Could not reach Kafka — start the RAG service and re-upload the document to process it.\n`);
  }

  console.log("─".repeat(52));
  console.log("🚀 Ready! Open http://localhost:3000");
  console.log("─".repeat(52));
  console.log(`\n  Dashboard login:`);
  console.log(`    URL:      http://localhost:3000/login`);
  console.log(`    Owner:    admin@acme.com    / admin123`);
  console.log(`    Agent:    agent@acme.com    / agent123`);
  console.log(`\n  Widget preview:`);
  console.log(`    http://localhost:3000/widget/acme-corp`);
  console.log(`\n  Embed snippet:`);
  console.log(`    <script src="http://localhost:3000/widget.js" data-org="acme-corp"></script>`);
  console.log();
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
