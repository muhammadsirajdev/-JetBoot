"use client";

import { ExternalLink, FileText, LoaderCircle, Search, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, EmptyState, Input, PageHeader, Panel, Select, StatusDot, tdClass, thClass, type Tone } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/cn";
import { formatRelative, plural } from "@/lib/format";

type Status = "PENDING" | "PROCESSING" | "READY" | "FAILED";
type Doc = { id: string; filename: string; filePath: string; status: Status; uploadedAt: string; _count: { chunks: number } };

const MAX_SIZE = 5 * 1024 * 1024;
const POLL_MS = 3000;

const statuses: Record<Status, { tone: Tone; label: string }> = {
  PENDING: { tone: "warn", label: "Waiting" },
  PROCESSING: { tone: "warn", label: "Processing" },
  READY: { tone: "good", label: "Ready" },
  FAILED: { tone: "bad", label: "Failed" },
};
const isBusy = (d: Doc) => d.status === "PENDING" || d.status === "PROCESSING";

export function KnowledgeManager({ initial }: { initial: Doc[] }) {
  const [docs, setDocs] = useState(initial);
  const [uploading, setUploading] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | "">("");
  const [toDelete, setToDelete] = useState<Doc | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/documents").catch(() => null);
    if (res?.ok) setDocs(await res.json());
  }, []);

  const busy = docs.some(isBusy);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [busy, refresh]);

  async function upload(files: File[]) {
    const valid = files.filter((file) => {
      if (!file.name.toLowerCase().endsWith(".txt")) toast.error(`${file.name} isn't a .txt file. Save it as plain text and try again.`);
      else if (file.size > MAX_SIZE) toast.error(`${file.name} is larger than 5 MB. Split it into smaller files.`);
      else if (file.size === 0) toast.error(`${file.name} is empty.`);
      else return true;
      return false;
    });
    setUploading(valid.map((f) => f.name));

    for (const file of valid) {
      const body = new FormData();
      body.append("file", file, file.name.replace(/\.txt$/i, ".txt"));
      const res = await fetch("/api/documents", { method: "POST", body }).catch(() => null);
      if (res?.ok) {
        toast.success(`${file.name} uploaded`);
      } else {
        const data = await res?.json().catch(() => null);
        toast.error(data?.error ?? `${file.name} couldn't be uploaded. Check that file storage and the queue are running.`);
      }
      setUploading((names) => names.filter((n) => n !== file.name));
      await refresh();
    }
  }

  async function open(doc: Doc) {
    const res = await fetch(`/api/documents/${doc.id}/view`).catch(() => null);
    if (!res?.ok) return toast.error(`${doc.filename} couldn't be opened.`);
    const { url } = await res.json();
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function remove(doc: Doc) {
    setDeleting(true);
    const res = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" }).catch(() => null);
    setDeleting(false);
    setToDelete(null);
    if (res?.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      toast.success(`${doc.filename} deleted`);
    } else {
      toast.error(`${doc.filename} couldn't be deleted. Try again.`);
    }
  }

  const visible = docs.filter(
    (d) => (!status || d.status === status) && d.filename.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <>
      <PageHeader
        title="Knowledge"
        description="The chatbot answers only from the documents here. If something isn't covered, it says so."
        actions={
          <Button variant="primary" onClick={() => fileInput.current?.click()}>
            <Upload size={15} aria-hidden /> Upload documents
          </Button>
        }
      />
      <input
        ref={fileInput}
        type="file"
        accept=".txt"
        multiple
        className="hidden"
        aria-label="Upload documents"
        onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ""; }}
      />

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
        onDrop={(e) => { e.preventDefault(); setDragging(false); upload([...e.dataTransfer.files]); }}
        className={cn("rounded-lg border border-dashed px-5 py-6 text-center transition-colors", dragging ? "border-focus bg-ai-soft" : "border-line-strong")}
      >
        <p className="font-medium">{dragging ? "Drop to upload" : "Drag documents here"}</p>
        <p className="text-control text-muted">Plain text files (.txt), up to 5 MB each</p>
      </div>

      <Panel flush>
        {docs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 p-4">
            <div className="relative min-w-48 flex-1 sm:max-w-xs">
              <Search size={15} aria-hidden className="absolute top-2.5 left-3 text-faint" />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search documents" placeholder="Search by name" className="pl-9" />
            </div>
            <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as Status | "")}>
              <option value="">Any status</option>
              {Object.entries(statuses).map(([value, s]) => <option key={value} value={value}>{s.label}</option>)}
            </Select>
            <p className="ml-auto text-control text-muted">{plural(docs.length, "document")}</p>
          </div>
        )}

        {uploading.length > 0 && (
          <ul role="status" className="border-t border-line first:border-t-0">
            {uploading.map((name) => (
              <li key={name} className="flex items-center gap-3 px-5 py-3 text-muted">
                <LoaderCircle size={16} aria-hidden className="animate-spin" /> Uploading {name}
              </li>
            ))}
          </ul>
        )}

        {visible.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-y border-line">
                <tr>
                  <th scope="col" className={thClass}>Document</th>
                  <th scope="col" className={thClass}>Status</th>
                  <th scope="col" className={cn(thClass, "hidden text-right md:table-cell")}>Passages</th>
                  <th scope="col" className={cn(thClass, "hidden sm:table-cell")}>Added</th>
                  <th scope="col" className={thClass}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.map((doc) => (
                  <tr key={doc.id}>
                    <td className={cn(tdClass, "w-full max-w-0")}>
                      <div className="flex items-center gap-3">
                        <FileText size={16} aria-hidden className="shrink-0 text-faint" />
                        <div className="min-w-0">
                          <p className="truncate font-medium" title={doc.filename}>{doc.filename}</p>
                          {doc.status === "FAILED" && <p className="text-xs text-bad-ink">Couldn&rsquo;t be read. Check the file has text, then delete and upload it again.</p>}
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}><StatusDot tone={statuses[doc.status].tone}>{statuses[doc.status].label}</StatusDot></td>
                    <td className={cn(tdClass, "hidden text-right text-control text-muted tabular-nums md:table-cell")}>{doc._count.chunks || ""}</td>
                    <td className={cn(tdClass, "hidden text-control whitespace-nowrap text-muted sm:table-cell")} suppressHydrationWarning>{formatRelative(doc.uploadedAt)}</td>
                    <td className={cn(tdClass, "py-1.5")}>
                      <div className="flex justify-end">
                        {/* Demo documents live on disk, so only stored files can be opened */}
                        {doc.filePath.startsWith("uploads/") && (
                          <Button variant="ghost" size="icon" aria-label={`Open ${doc.filename}`} title="Open" onClick={() => open(doc)}>
                            <ExternalLink size={15} aria-hidden />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" aria-label={`Delete ${doc.filename}`} title="Delete" onClick={() => setToDelete(doc)}>
                          <Trash2 size={15} aria-hidden />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : docs.length > 0 ? (
          <EmptyState title="No documents match" action={<Button onClick={() => { setQuery(""); setStatus(""); }}>Clear filters</Button>} />
        ) : uploading.length === 0 && (
          <EmptyState title="Nothing for the chatbot to read yet">
            Start with what customers ask most: pricing, refunds, opening hours, how to get help.
          </EmptyState>
        )}
      </Panel>

      {toDelete && (
        <ConfirmDialog title={`Delete ${toDelete.filename}?`} confirmLabel="Delete document" busy={deleting} onConfirm={() => remove(toDelete)} onClose={() => setToDelete(null)}>
          The chatbot will stop using it right away. The current suggested questions are cleared too, until you upload another document.
        </ConfirmDialog>
      )}
    </>
  );
}
