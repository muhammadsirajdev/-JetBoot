"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { Button, Callout } from "@/components/ui";

type State = { error?: string } | null;

export function AuthForm({ action, submitLabel, pendingLabel, children }: {
  action: (prev: State, data: FormData) => Promise<State>; submitLabel: string; pendingLabel: string; children: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, null);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        // Submitting by hand keeps what was typed when there's an error; React would clear the form.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {state?.error && <Callout tone="bad">{state.error}</Callout>}
      {children}
      <Button type="submit" variant="primary" disabled={pending} className="w-full">{pending ? pendingLabel : submitLabel}</Button>
    </form>
  );
}
