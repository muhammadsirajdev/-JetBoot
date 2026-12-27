export const DEFAULT_ACCENT = "#0e6ba8";

export type WidgetTheme = { botName: string; accentColor: string; welcomeMessage: string };

/** Fills in anything the workspace hasn't customised yet. */
export function resolveTheme(raw: unknown): WidgetTheme {
  const theme = (raw ?? {}) as Partial<WidgetTheme>;
  return {
    botName: theme.botName ?? "AI Assistant",
    accentColor: theme.accentColor ?? DEFAULT_ACCENT,
    welcomeMessage:
      theme.welcomeMessage ?? `Hi! I'm ${theme.botName ?? "your AI assistant"}. How can I help you today?`,
  };
}

export const isThemeSaved = (raw: unknown) => Boolean((raw as Partial<WidgetTheme> | null)?.botName);
