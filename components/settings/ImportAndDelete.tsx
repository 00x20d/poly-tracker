"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { deleteAllData, importData } from "@/lib/api";
import type { ExportBundle } from "@/lib/types";

export function ImportAndDelete() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setImporting(true);
    setError(null);
    setImportMessage(null);
    try {
      const bundle = JSON.parse(await file.text()) as ExportBundle;
      const result = await importData(bundle);
      const parts = [
        `${result.entries} ${result.entries === 1 ? "sleep" : "sleeps"}`,
        `${result.checkins} ${result.checkins === 1 ? "check-in" : "check-ins"}`,
      ];
      if (result.schedule) parts.push("schedule");
      setImportMessage(`Imported ${parts.join(", ")}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read that file.");
    } finally {
      setImporting(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteAllData();
      window.location.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete your data.");
      setDeleting(false);
    }
  };

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Import and delete</h2>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Restore a JSON export</p>
          <p className="truncate text-xs text-muted-foreground">
            {importing ? "Importing…" : (importMessage ?? "Existing rows are kept")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={importing}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-60"
        >
          <Upload className="size-3.5" aria-hidden />
          Choose file
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
        />
      </div>

      <div className="space-y-2 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium">Delete everything</p>
          <p className="text-xs text-muted-foreground">sleeps, check-ins, schedule</p>
        </div>
        <div className="flex gap-2">
          <input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder="type delete"
            aria-label="Type delete to confirm"
            className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
          />
          <button
            type="button"
            onClick={() => void handleDeleteAll()}
            disabled={confirmation.trim().toLowerCase() !== "delete" || deleting}
            className="h-9 shrink-0 rounded-lg bg-skipped px-3 text-xs font-semibold text-white disabled:opacity-40"
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}
    </section>
  );
}
