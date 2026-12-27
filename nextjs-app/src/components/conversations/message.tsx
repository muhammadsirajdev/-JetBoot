import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Sender = "END_USER" | "BOT" | "MEMBER";

const styles: Record<Sender, string> = {
  END_USER: "bg-sunken",
  BOT: "bg-ai-soft",
  MEMBER: "bg-team-soft",
};

/** Dashboard view of a message: visitors on the left, whoever answered on the right. */
export function Message({ sender, name, time, children }: { sender: Sender; name: string; time?: string; children: ReactNode }) {
  const answer = sender !== "END_USER";
  return (
    <div className={cn("flex flex-col", answer ? "items-end" : "items-start")}>
      <div className={cn("max-w-[min(85%,34rem)] rounded-lg px-3.5 py-2 break-words whitespace-pre-wrap", styles[sender], answer ? "rounded-br-sm" : "rounded-bl-sm")}>
        {children}
      </div>
      <p className="mt-1 text-xs text-faint">{name}{time && <span className="ml-2">{time}</span>}</p>
    </div>
  );
}
