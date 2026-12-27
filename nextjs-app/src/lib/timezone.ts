import "server-only";
import { cookies } from "next/headers";

/** The viewer's time zone, stored in a cookie by the app shell. */
export async function getTimeZone(): Promise<string> {
  const saved = (await cookies()).get("tz")?.value;
  if (saved) {
    try {
      const name = decodeURIComponent(saved);
      new Intl.DateTimeFormat("en-US", { timeZone: name });
      return name;
    } catch {
      // not a real time zone
    }
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
