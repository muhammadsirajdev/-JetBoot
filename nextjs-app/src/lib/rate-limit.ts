import { redis } from "./redis";

/**
 * Returns true if the request is within the limit, false if it should be rejected.
 * Uses a fixed window counter keyed by `{key}:{windowIndex}`.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSec: number
): Promise<boolean> {
  const window = Math.floor(Date.now() / (windowSec * 1000));
  const rkey = `rl:${key}:${window}`;

  const pipeline = redis.pipeline();
  pipeline.incr(rkey);
  pipeline.expire(rkey, windowSec);
  const [[, count]] = await pipeline.exec() as [[null, number]];

  return count <= limit;
}
