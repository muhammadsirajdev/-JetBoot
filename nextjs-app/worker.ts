import "dotenv/config"; // must be first — loads .env before any db/redis imports
import { Kafka } from "kafkajs";
import { processDocument } from "./src/lib/rag/process-document";

const TOPIC = "document.uploaded";
const HEARTBEAT_MS = 5_000;

const kafka = new Kafka({
  clientId: "rag-worker",
  brokers: [process.env.KAFKA_BOOTSTRAP_SERVERS ?? "localhost:9092"],
});
const consumer = kafka.consumer({ groupId: "rag-service" });

async function main() {
  const admin = kafka.admin();
  await admin.connect();
  if (!(await admin.listTopics()).includes(TOPIC)) {
    await admin.createTopics({ topics: [{ topic: TOPIC }] });
  }
  await admin.disconnect();

  await consumer.connect();
  await consumer.subscribe({ topic: TOPIC, fromBeginning: true });
  await consumer.run({
    eachMessage: async ({ message, heartbeat }) => {
      let event;
      try {
        event = JSON.parse(message.value?.toString() ?? "");
      } catch {
        console.error(`[worker] skipping malformed message at offset ${message.offset}`);
        return;
      }

      // Large documents can outlast Kafka's session timeout, so keep the session alive.
      const timer = setInterval(() => heartbeat().catch(() => {}), HEARTBEAT_MS);
      try {
        await processDocument(event);
      } finally {
        clearInterval(timer);
      }
    },
  });
  console.log(`[worker] listening on ${TOPIC}`);
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await consumer.disconnect();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("[worker] failed to start:", err);
  process.exit(1);
});
