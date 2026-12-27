import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { readableOn } from "@/lib/color";

/** Shared by the live widget, the playground and the appearance preview, so they always match. */

export function WidgetHeader({ botName, orgName, accent, children }: { botName: string; orgName: string; accent: string; children?: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-3 px-4 py-3" style={{ background: accent, color: readableOn(accent) }}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-heading leading-tight font-semibold">{botName}</p>
        <p className="truncate text-xs opacity-85">{orgName}</p>
      </div>
      {children}
    </div>
  );
}

export function Bubble({ from, accent, children }: { from: "me" | "them"; accent: string; children: ReactNode }) {
  const mine = from === "me";
  return (
    <div className={cn("flex", mine && "justify-end")}>
      <div
        className={cn("max-w-[85%] rounded-xl px-3.5 py-2 break-words whitespace-pre-wrap", mine ? "rounded-br-sm" : "rounded-bl-sm bg-sunken")}
        style={mine ? { background: accent, color: readableOn(accent) } : undefined}
      >
        {children}
      </div>
    </div>
  );
}

export function Typing({ label }: { label: string }) {
  return (
    <div role="status" className="flex w-fit items-center gap-1 rounded-xl rounded-bl-sm bg-sunken px-3.5 py-3.5">
      <span className="sr-only">{label}</span>
      {[0, 150, 300].map((delay) => (
        <span key={delay} aria-hidden className="size-1.5 rounded-full bg-muted" style={{ animation: `typing 1.2s ${delay}ms infinite` }} />
      ))}
    </div>
  );
}

export function SuggestedQuestion({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn("block w-full rounded-lg border border-line-strong px-3 py-2 text-left text-control transition-colors hover:border-ink", className)}
      {...props}
    />
  );
}

/** Enter sends, Shift+Enter starts a new line. */
export function Composer({ value, onChange, onSend, placeholder, disabled, accent }: {
  value: string; onChange: (value: string) => void; onSend: () => void; placeholder: string; disabled?: boolean; accent?: string;
}) {
  const blocked = disabled || !value.trim();
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (!blocked) onSend(); }}
      className="flex items-end gap-2 rounded-lg border border-line-strong bg-surface p-1.5 pl-3 focus-within:border-focus focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-focus"
    >
      <textarea
        rows={1}
        maxLength={1000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (!blocked) onSend();
        }}
        aria-label={placeholder}
        placeholder={placeholder}
        className="field-sizing-content max-h-32 min-h-8 flex-1 resize-none bg-transparent py-1.5 leading-5 text-ink outline-none placeholder:text-faint"
      />
      <button
        type="submit"
        disabled={blocked}
        className={cn("h-8 shrink-0 rounded-md px-3 text-control font-medium transition-opacity disabled:opacity-40", !accent && "bg-primary text-on-primary")}
        style={accent ? { background: accent, color: readableOn(accent) } : undefined}
      >
        Send
      </button>
    </form>
  );
}
