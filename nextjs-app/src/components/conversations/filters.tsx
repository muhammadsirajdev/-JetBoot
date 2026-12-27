"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button, Input, Select } from "@/components/ui";

const selects = [
  { name: "type", label: "Handled by", options: [["", "AI and team"], ["BOT", "AI"], ["LIVE", "Team"]] },
  { name: "status", label: "Status", options: [["", "Any status"], ["open", "Open"], ["closed", "Closed"]] },
  { name: "days", label: "Started", options: [["", "Any time"], ["1", "Last 24 hours"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]] },
];

/** Filters live in the URL, so a filtered list can be bookmarked or shared. */
export function ConversationFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filtered = ["q", "type", "status", "days"].some((k) => params.get(k));

  function set(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    router.replace(`${pathname}?${next}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        role="search"
        className="relative min-w-56 flex-1 sm:max-w-xs"
        onSubmit={(e) => {
          e.preventDefault();
          set("q", String(new FormData(e.currentTarget).get("q")).trim());
        }}
      >
        <Search size={15} aria-hidden className="absolute top-2.5 left-3 text-faint" />
        <Input key={params.get("q")} name="q" type="search" defaultValue={params.get("q") ?? ""} aria-label="Search messages and visitors" placeholder="Search messages or visitor" className="pl-9" />
      </form>
      {selects.map((s) => (
        <Select key={s.name} aria-label={s.label} value={params.get(s.name) ?? ""} onChange={(e) => set(s.name, e.target.value)}>
          {s.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      ))}
      {filtered && <Button variant="ghost" onClick={() => router.replace(pathname)}>Clear filters</Button>}
    </div>
  );
}
