"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import { DrawerModal } from "@/components/DrawerModal";

interface ConfirmDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDrawer({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Ya, Hapus",
  onConfirm,
}: ConfirmDrawerProps) {
  return (
    <DrawerModal open={open} onOpenChange={onOpenChange} title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <p>{description}</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={async () => {
              await onConfirm();
              onOpenChange(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-400 active:scale-[0.99]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirmLabel}
          </button>
        </div>
      </div>
    </DrawerModal>
  );
}
