/** How long a visitor can be away and still continue the same chat. */
export const REJOIN_WINDOW_MS = Number(process.env.CHAT_REJOIN_MINUTES || 20) * 60_000;
