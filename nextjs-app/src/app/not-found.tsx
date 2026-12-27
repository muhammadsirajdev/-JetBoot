import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-4 px-8 sm:px-[12vw]">
      <Logo />
      <h1 className="text-title font-semibold tracking-tight">This page doesn&rsquo;t exist</h1>
      <p className="max-w-[50ch] text-muted">
        The address may be mistyped. If you followed an invite link, it may have expired or been used already. Ask for a new one.
      </p>
      <ButtonLink href="/dashboard" variant="primary">Go to dashboard</ButtonLink>
    </main>
  );
}
