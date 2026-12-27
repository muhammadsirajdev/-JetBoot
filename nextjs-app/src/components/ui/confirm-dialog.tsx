"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui";

/** Uses the native dialog, which traps focus and closes on Escape. Render it only while open. */
export function ConfirmDialog({ title, children, confirmLabel, busy, onConfirm, onClose }: {
  title: string; children: ReactNode; confirmLabel: string; busy?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="confirm-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-line bg-surface p-6 text-ink shadow-xl"
    >
      <h2 id="confirm-title" className="text-heading font-semibold">{title}</h2>
      <div className="mt-1.5 text-muted">{children}</div>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={() => ref.current?.close()}>Cancel</Button>
        <Button variant="danger" disabled={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
