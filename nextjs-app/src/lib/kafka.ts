import { Kafka } from "kafkajs";

const kafka = new Kafka({
  clientId: "nextjs-app",
  brokers: [process.env.KAFKA_BOOTSTRAP_SERVERS ?? "localhost:9092"],
});

export const producer = kafka.producer();

let connected = false;

export async function getProducer() {
  if (!connected) {
    await producer.connect();
    connected = true;
  }
  return producer;
}
