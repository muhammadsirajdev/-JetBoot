"use client";

import { useEffect } from "react";
import { Button, EmptyState, Page, Panel } from "@/components/ui";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);

  return (
    <Page>
      <Panel>
        <EmptyState title="This page couldn't load" action={<Button variant="primary" onClick={reset}>Try again</Button>}>
          The database or cache may be unreachable. Your data is safe. If it keeps happening, check that all services are running.
        </EmptyState>
      </Panel>
    </Page>
  );
}
