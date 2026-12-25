"use client";

export function OutboxBanner({
  outboxCount,
  syncError,
  flushing,
  onDiscard,
  onRetry,
}: {
  outboxCount: number;
  syncError: string | null;
  flushing: boolean;
  onDiscard: () => void;
  onRetry: () => void;
}) {
  if (outboxCount === 0) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">
          {syncError
            ? `${outboxCount} ${outboxCount === 1 ? "save" : "saves"} couldn't be sent`
            : `${outboxCount} ${outboxCount === 1 ? "save" : "saves"} waiting for a connection`}
        </p>
        {syncError && <p className="truncate text-[11px] text-skipped">{syncError}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        {syncError && (
          <button
            type="button"
            onClick={onDiscard}
            disabled={flushing}
            className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-medium disabled:opacity-60"
          >
            Discard
          </button>
        )}
        <button
          type="button"
          onClick={onRetry}
          disabled={flushing}
          className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-medium disabled:opacity-60"
        >
          {flushing ? "Syncing…" : "Retry"}
        </button>
      </div>
    </div>
  );
}
