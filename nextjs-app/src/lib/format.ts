export function formatNumber(n: number) {
  return n >= 10_000
    ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n)
    : n.toLocaleString("en-US");
}

export function formatDuration(ms: number) {
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))} sec`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} min`;
  return `${(ms / 3_600_000).toFixed(1)} hr`;
}

export function formatRelative(date: Date | string, now = Date.now()) {
  const diff = now - new Date(date).getTime();
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} hr ago`;
  const days = Math.floor(diff / 86_400_000);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function formatDateTime(date: Date | string, timeZone?: string) {
  return new Date(date).toLocaleString("en-US", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone,
  });
}

export function formatDate(date: Date | string, timeZone?: string) {
  return new Date(date).toLocaleDateString("en-US", {
    day: "numeric", month: "short", year: "numeric", timeZone,
  });
}

export function formatTime(date: Date | string, timeZone?: string) {
  return new Date(date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone });
}

export function formatHour(hour: number) {
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

/** Visitors are anonymous, so shorten "widget-1798377994507" to something people can say. */
export function visitorName(identifier: string) {
  const digits = identifier.match(/(\d{4})$/)?.[1];
  return digits ? `Visitor ${digits}` : identifier;
}
