import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

const examples = [
  { question: "Can I change my delivery address?", answer: "Yes, until the order ships. Open the order and choose Edit address.", by: "Answered by AI, from your documents", box: "bg-ai-soft", dot: "bg-ai" },
  { question: "My parcel arrived damaged.", answer: "I'm sorry about that. Send me the order number and I'll arrange a replacement.", by: "Answered by your team, in live chat", box: "bg-team-soft", dot: "bg-team" },
];

export function AuthShell({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <main className="flex flex-col bg-surface px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-title font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 mb-7 text-muted">{description}</p>
          {children}
        </div>
      </main>
      <aside className="hidden flex-col justify-center border-l border-line px-12 lg:flex xl:px-20">
        <p className="max-w-[24ch] text-3xl leading-10 font-semibold tracking-tight">
          AI answers what it knows. Your team takes the rest.
        </p>
        <div className="mt-10 max-w-md space-y-8">
          {examples.map((e) => (
            <figure key={e.question} className="space-y-2">
              <p className="w-fit max-w-[85%] rounded-lg rounded-bl-sm border border-line bg-surface px-3.5 py-2">{e.question}</p>
              <p className={`ml-auto w-fit max-w-[85%] rounded-lg rounded-br-sm px-3.5 py-2 ${e.box}`}>{e.answer}</p>
              <figcaption className="flex items-center justify-end gap-2 text-xs text-muted">
                <span aria-hidden className={`size-2 rounded-full ${e.dot}`} />{e.by}
              </figcaption>
            </figure>
          ))}
        </div>
      </aside>
    </div>
  );
}
