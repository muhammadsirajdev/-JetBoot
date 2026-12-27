"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Bubble, Composer, SuggestedQuestion, Typing, WidgetHeader } from "@/components/widget/parts";
import { Button, Callout } from "@/components/ui";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import type { WidgetTheme } from "@/lib/widget-theme";

type Source = { filename: string; content: string };
type Turn = { id: number; question: string; answer?: string; sources?: Source[]; ms?: number; error?: string };

export function Playground({ theme, orgName, questions }: { theme: WidgetTheme; orgName: string; questions: string[] }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  const busy = turns.some((t) => !t.answer && !t.error);
  const selected = turns.find((t) => t.id === selectedId);
  const accent = theme.accentColor;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  async function ask(question: string) {
    if (busy) return;
    const id = nextId.current++;
    setInput("");
    setTurns((prev) => [...prev, { id, question }]);

    const res = await fetch("/api/playground", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    const result = res?.ok ? data : { error: data?.error ?? "Couldn't reach JetBoot. Check your connection and try again." };
    setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, ...result } : t)));
    setSelectedId(id);
  }

  return (
    <div className="grid items-stretch gap-7 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <section aria-label="Test chat" className="force-light flex h-[min(38rem,75dvh)] flex-col overflow-hidden rounded-xl border border-line-strong bg-surface text-ink shadow-lg">
        <WidgetHeader botName={theme.botName} orgName={orgName} accent={accent}>
          <button
            type="button"
            onClick={() => { setTurns([]); setSelectedId(null); }}
            disabled={turns.length === 0 || busy}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-control font-medium hover:bg-black/10 disabled:opacity-50"
          >
            <RotateCcw size={14} aria-hidden /> Start over
          </button>
        </WidgetHeader>
        <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          <Bubble from="them" accent={accent}>{theme.welcomeMessage}</Bubble>
          {turns.length === 0 && questions.slice(0, 5).map((q) => (
            <SuggestedQuestion key={q} onClick={() => ask(q)}>{q}</SuggestedQuestion>
          ))}
          {turns.map((t) => (
            <div key={t.id} className="space-y-3">
              <Bubble from="me" accent={accent}>{t.question}</Bubble>
              {t.answer ? (
                <div>
                  <Bubble from="them" accent={accent}>{t.answer}</Bubble>
                  <button
                    type="button"
                    aria-pressed={selectedId === t.id}
                    onClick={() => setSelectedId(t.id)}
                    className={cn("mt-1 text-xs underline-offset-4 hover:underline", selectedId === t.id ? "font-medium text-ink" : "text-faint")}
                  >
                    {selectedId === t.id ? "Showing sources" : "Show sources"}
                  </button>
                </div>
              ) : t.error ? (
                <p role="alert" className="text-control text-bad-ink">
                  {t.error}{" "}
                  <button type="button" className="font-medium underline underline-offset-4" onClick={() => { setTurns((p) => p.filter((x) => x.id !== t.id)); ask(t.question); }}>Ask again</button>
                </p>
              ) : (
                <Typing label="Writing an answer" />
              )}
            </div>
          ))}
        </div>
        <div className="p-3 pt-0">
          <Composer value={input} onChange={setInput} onSend={() => ask(input.trim())} placeholder="Ask a question" disabled={busy} accent={accent} />
        </div>
      </section>

      <section aria-label="Sources" className="min-w-0 lg:h-[min(38rem,75dvh)] lg:overflow-y-auto">
        <h2 className="text-heading font-semibold">Where the answer came from</h2>
        {selected?.sources ? (
          <>
            <p className="mt-0.5 text-control text-muted">
              For &ldquo;{selected.question}&rdquo;. Answered in {(selected.ms! / 1000).toFixed(1)} seconds.
            </p>
            {selected.sources.length > 0 ? (
              <>
                <p className="mt-4 text-control text-muted">
                  The AI was given {plural(selected.sources.length, "passage")}, closest match first. It may not have used all of them.
                </p>
                <ol className="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
                  {selected.sources.map((s, i) => (
                    <li key={i}>
                      <details open={i === 0} className="px-5 py-3">
                        <summary className="font-medium">{s.filename}</summary>
                        <p className="mt-2 max-h-56 max-w-[75ch] overflow-y-auto text-control text-muted">{s.content}</p>
                      </details>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <div className="mt-4"><Callout tone="warn">No documents were available, so the chatbot had nothing to answer from.</Callout></div>
            )}
          </>
        ) : (
          <div className="mt-2 max-w-[60ch] space-y-3 text-muted">
            <p>Ask a question and the passages behind the answer appear here.</p>
            <p>If an answer is wrong, check the passage first. The fix is usually in the document: add what&rsquo;s missing, or correct what&rsquo;s out of date.</p>
            <p>Each question is answered on its own. The chatbot doesn&rsquo;t remember earlier questions in the same chat.</p>
          </div>
        )}
        {turns.length > 0 && (
          <Button size="sm" className="mt-5 lg:hidden" onClick={() => scroller.current?.scrollIntoView({ block: "center" })}>Back to chat</Button>
        )}
      </section>
    </div>
  );
}
