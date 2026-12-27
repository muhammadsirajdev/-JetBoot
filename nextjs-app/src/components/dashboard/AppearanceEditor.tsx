"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateWidgetTheme } from "@/app/actions/widget";
import { Bubble, SuggestedQuestion, WidgetHeader } from "@/components/widget/parts";
import { Button, buttonClass, Field, Input, PageHeader, Panel, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isHexColor } from "@/lib/color";
import { DEFAULT_ACCENT, type WidgetTheme } from "@/lib/widget-theme";

const SWATCHES = [
  ["#0e6ba8", "Blue"], ["#17323f", "Ink"], ["#1b7f4d", "Green"], ["#b3261e", "Red"], ["#d0661b", "Orange"], ["#f2c230", "Yellow"],
];

export function AppearanceEditor({ initial, orgName, slug, questions }: {
  initial: WidgetTheme; orgName: string; slug: string; questions: string[];
}) {
  const [saved, setSaved] = useState(initial);
  const [theme, setTheme] = useState(initial);
  const [saving, startSaving] = useTransition();

  const set = (change: Partial<WidgetTheme>) => setTheme((t) => ({ ...t, ...change }));
  const dirty = JSON.stringify(theme) !== JSON.stringify(saved);
  const validColor = isHexColor(theme.accentColor);
  const accent = validColor ? theme.accentColor : DEFAULT_ACCENT;

  function save(e: React.FormEvent) {
    e.preventDefault();
    startSaving(async () => {
      const body = new FormData();
      for (const [key, value] of Object.entries(theme)) body.append(key, value);
      const { error } = await updateWidgetTheme(body).catch(() => ({ error: "Changes couldn't be saved. Try again." }));
      if (error) toast.error(error);
      else {
        setSaved(theme);
        toast.success("Changes saved. They're live on your website.");
      }
    });
  }

  return (
    <form onSubmit={save} className="space-y-7">
      <PageHeader
        title="Appearance"
        description="How the chatbot introduces itself and looks on your website."
        actions={
          <>
            {dirty && <Button disabled={saving} onClick={() => setTheme(saved)}>Discard</Button>}
            <Button type="submit" variant="primary" disabled={!dirty || !validColor || saving}>{saving ? "Saving…" : "Save changes"}</Button>
          </>
        }
      />
      <div className="grid items-start gap-7 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-7">
          <Panel title="Identity">
            <div className="space-y-5">
              <Field label="Name" htmlFor="botName" hint="Shown at the top of the chat.">
                <Input id="botName" required maxLength={40} value={theme.botName} onChange={(e) => set({ botName: e.target.value })} aria-describedby="botName-hint" />
              </Field>
              <Field label="Welcome message" htmlFor="welcomeMessage" hint="The first thing visitors read. Say what the chatbot can help with.">
                <Textarea id="welcomeMessage" required rows={3} maxLength={300} value={theme.welcomeMessage} onChange={(e) => set({ welcomeMessage: e.target.value })} aria-describedby="welcomeMessage-hint" />
              </Field>
            </div>
          </Panel>
          <Panel title="Brand colour" description="Used for the header, buttons and visitor messages. Text on it switches between light and dark so it stays readable.">
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map(([hex, name]) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={name}
                  aria-pressed={accent.toLowerCase() === hex}
                  title={name}
                  onClick={() => set({ accentColor: hex })}
                  className={cn("size-8 rounded-md border border-line-strong", accent.toLowerCase() === hex && "ring-2 ring-ink ring-offset-2 ring-offset-surface")}
                  style={{ background: hex }}
                />
              ))}
              <span aria-hidden className="mx-2 h-6 w-px bg-line-strong" />
              <input type="color" aria-label="Pick a custom colour" value={accent} onChange={(e) => set({ accentColor: e.target.value })} className="h-9 w-11 cursor-pointer rounded-md border border-line-strong bg-surface p-1" />
              <Input aria-label="Colour as a hex code" value={theme.accentColor} onChange={(e) => set({ accentColor: e.target.value.trim() })} aria-invalid={!validColor} className="w-28" />
            </div>
            {!validColor && <p role="alert" className="mt-2 text-control text-bad-ink">Use six characters after the #, like #0e6ba8.</p>}
          </Panel>
        </div>

        <aside aria-label="Preview" className="space-y-3 lg:sticky lg:top-8">
          <div className="flex items-center justify-between">
            <h2 className="text-heading font-semibold">Preview</h2>
            <a href={`/widget/${slug}`} target="_blank" rel="noreferrer" className={buttonClass({ variant: "ghost", size: "sm" })}>Open the live chat</a>
          </div>
          <div className="force-light flex h-120 flex-col overflow-hidden rounded-xl border border-line-strong bg-surface text-ink shadow-lg">
            <WidgetHeader botName={theme.botName || "AI Assistant"} orgName={orgName} accent={accent} />
            <div className="flex-1 space-y-3 overflow-hidden p-4">
              <Bubble from="them" accent={accent}>{theme.welcomeMessage || "Your welcome message"}</Bubble>
              {questions.slice(0, 3).map((q) => <SuggestedQuestion key={q}>{q}</SuggestedQuestion>)}
              <Bubble from="me" accent={accent}>A visitor&rsquo;s message looks like this</Bubble>
            </div>
          </div>
        </aside>
      </div>
    </form>
  );
}
