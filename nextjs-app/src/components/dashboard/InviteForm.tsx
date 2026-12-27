"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Callout, Field, Input } from "@/components/ui";
import { CopyButton } from "@/components/ui/copy-button";

export function InviteForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ email: string; url: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInvite(null);
    setSending(true);
    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setSending(false);
    if (!res?.ok) return setError(data?.error ?? "The link couldn't be created. Try again.");
    setInvite({ email, url: data.inviteUrl });
    setEmail("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Field label="Email address" htmlFor="invite-email">
            <Input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="agent@company.com" />
          </Field>
        </div>
        <Button type="submit" variant="primary" disabled={sending}>{sending ? "Creating link…" : "Create invite link"}</Button>
      </form>
      {error && <Callout tone="bad">{error}</Callout>}
      {invite && (
        <Callout tone="good" title={`Send this link to ${invite.email}`}>
          <p>It works once and expires in 7 days.</p>
          <div className="mt-2 flex items-center gap-2">
            <Input readOnly aria-label="Invite link" value={invite.url} onFocus={(e) => e.target.select()} />
            <CopyButton text={invite.url} label="Copy link" />
          </div>
        </Callout>
      )}
    </div>
  );
}
