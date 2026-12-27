const CHUNK_SIZE = 400; // words
const CHUNK_OVERLAP = 50; // words shared with the previous chunk

export function chunkText(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  for (let start = 0; start < words.length; start += CHUNK_SIZE - CHUNK_OVERLAP) {
    chunks.push(words.slice(start, start + CHUNK_SIZE).join(" "));
  }
  return chunks;
}
