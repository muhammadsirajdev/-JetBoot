import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { acceptInvite } from "@/app/actions/invite";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button, Callout, Field, Input } from "@/components/ui";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Join your team" };

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
};

export default async function AcceptInvitePage({ params, searchParams }: Props) {
  const { token } = await params;
  const { error } = await searchParams;

  const invite = await db.invite.findUnique({ where: { token } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) notFound();
  const org = await db.organization.findUnique({ where: { id: invite.orgId } });

  return (
    <AuthShell title={`Join ${org?.name ?? "the team"}`} description="You've been invited to answer live chats as a support agent.">
      <form action={acceptInvite.bind(null, token)} className="space-y-4">
        {error && <Callout tone="bad">{error}</Callout>}
        <Field label="Email" htmlFor="email" hint="You'll sign in with this address.">
          <Input id="email" type="email" value={invite.email} autoComplete="username" readOnly />
        </Field>
        <Field label="Your name" htmlFor="name">
          <Input id="name" name="name" autoComplete="name" required />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 6 characters.">
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={6} required />
        </Field>
        <Button type="submit" variant="primary" className="w-full">Join team</Button>
      </form>
    </AuthShell>
  );
}
