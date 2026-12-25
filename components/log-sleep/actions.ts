import { createEntry, isOfflineError, updateEntry } from "@/lib/api";
import { addToOutbox, outboxEntry } from "@/lib/outbox";
import type { Entry, EntryInput } from "@/lib/types";
import type { FormState } from "./types";

export async function persistSleepEntry({
  entry,
  initialStart,
  form,
  startedAt,
  endedAt,
  durationMin,
  onsetMin,
  wakeMin,
  skipDetails,
  onSaved,
  onQueued,
  onOpenChange,
}: {
  entry: Entry | null;
  initialStart: number | null | undefined;
  form: FormState;
  startedAt: number;
  endedAt: number | null;
  durationMin: number | null;
  onsetMin: number | null;
  wakeMin: number | null;
  skipDetails: boolean;
  onSaved: (entry: Entry) => void;
  onQueued?: (entry: Entry) => void;
  onOpenChange: (open: boolean) => void;
}): Promise<void> {
  const payload: EntryInput = {
    kind: form.kind,
    startedAt,
    endedAt,
    onsetMin: form.noSleep ? durationMin : onsetMin,
    wakeMin: form.noSleep ? 0 : wakeMin,
    quality: form.quality,
    energyBefore: skipDetails ? null : form.energyBefore,
    energyAfter: form.energyAfter,
    sleepinessBefore: form.kind === "skipped" ? null : form.sleepinessBefore,
    mood: skipDetails ? null : form.mood,
    focus: skipDetails ? null : form.focus,
    easeOfSleep: skipDetails ? null : form.easeOfSleep,
    caffeineMg:
      skipDetails || form.caffeineText.trim() === "" ? null : Number(form.caffeineText.trim()),
    substances: skipDetails ? null : form.substances.trim() || null,
    notes: skipDetails ? null : form.notes.trim() || null,
    source: entry ? entry.source : initialStart ? "timer" : "manual",
  };

  if (entry) {
    onSaved(await updateEntry(entry.id, payload));
    onOpenChange(false);
    return;
  }

  try {
    onSaved(await createEntry(payload));
    onOpenChange(false);
  } catch (caught) {
    if (!onQueued || !isOfflineError(caught)) throw caught;
    const record = await addToOutbox(payload);
    onQueued(outboxEntry(record));
    onOpenChange(false);
  }
}
