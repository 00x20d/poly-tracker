"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Screen-reader description of the sheet. */
  description: string;
  /** Zero-based step index. Shows a step label and progress segments when provided with `steps`. */
  step?: number;
  steps?: number;
  size?: "md" | "lg";
  children: ReactNode;
  footer: ReactNode;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  step,
  steps,
  size = "md",
  children,
  footer,
}: SheetProps) {
  const showProgress = step !== undefined && steps !== undefined && steps > 0;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <Dialog.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-border bg-card text-card-foreground shadow-2xl outline-none",
            size === "lg" ? "max-w-lg" : "max-w-md",
          )}
        >
          <div className="mx-auto mt-3 h-1.5 w-10 shrink-0 rounded-full bg-border" aria-hidden />
          <div className="flex items-center justify-between gap-3 px-5 pt-3">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold tracking-tight">{title}</Dialog.Title>
              {showProgress && (
                <p className="text-[11px] text-muted-foreground">
                  Step {step + 1} of {steps}
                </p>
              )}
              <VisuallyHidden asChild>
                <Dialog.Description>{description}</Dialog.Description>
              </VisuallyHidden>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </Dialog.Close>
          </div>
          {showProgress && (
            <div className="mt-2 flex gap-1 px-5" aria-hidden>
              {Array.from({ length: steps }, (_, index) => (
                <span
                  key={index}
                  className={cn("h-1 flex-1 rounded-full", index <= step ? "bg-primary" : "bg-muted")}
                />
              ))}
            </div>
          )}
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-5">{children}</div>
          <div className="pb-safe shrink-0 border-t border-border bg-card px-5 py-3">{footer}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
