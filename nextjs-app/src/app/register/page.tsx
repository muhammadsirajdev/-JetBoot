import type { Metadata } from "next";
import Link from "next/link";
import { register } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { Field, Input, linkClass } from "@/components/ui";

export const metadata: Metadata = { title: "Create a workspace" };

export default function RegisterPage() {
  return (
    <AuthShell title="Create a workspace" description={<>Already have an account? <Link href="/login" className={linkClass}>Sign in</Link></>}>
      <AuthForm action={register} submitLabel="Create workspace" pendingLabel="Creating workspace…">
        <Field label="Company name" htmlFor="orgName" hint="Visitors see this in the chat.">
          <Input id="orgName" name="orgName" autoComplete="organization" minLength={2} required />
        </Field>
        <Field label="Your name" htmlFor="name">
          <Input id="name" name="name" autoComplete="name" minLength={2} required />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        </Field>
      </AuthForm>
    </AuthShell>
  );
}
