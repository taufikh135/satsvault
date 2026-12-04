"use client";

import { Check, Sparkles, X } from "lucide-react";
import { formatBtcOrSats, formatRawFiat } from "@/lib/format";
import { repo } from "@/lib/repo";
import { generateId } from "@/lib/utils";
import type { DisplayUnit, PendingDcaTopUp } from "@/types";

interface TopUpDcaBannerProps {
  pendingTopUps: PendingDcaTopUp[];
  displayUnit: DisplayUnit;
  hideBalances: boolean;
}

export function TopUpDcaBanner({
  pendingTopUps,
  displayUnit,
  hideBalances,
}: TopUpDcaBannerProps) {
  if (pendingTopUps.length === 0) return null;

  const handleRecord = async (item: PendingDcaTopUp) => {
    const today = new Date(item.detectedAt).toISOString().split("T")[0];
    const pricePerBtc =
      item.deltaBtc > 0 ? item.estimatedFiat / item.deltaBtc : 0;

    await repo.recordTopUp(item, {
      id: generateId(),
      date: today,
      btcAmount: item.deltaBtc,
      fiatSpent: item.estimatedFiat,
      fiatCurrency: item.fiatCurrency,
      pricePerBtc,
      walletId: item.walletId,
      bucketId: item.bucketId,
      notes: `Auto-deteksi top-up on-chain (${item.walletLabel})`,
      createdAt: item.detectedAt,
    });
  };

  return (
    <div className="space-y-2">
      {pendingTopUps.map((item) => (
        <div
          key={item.id}
          className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-semibold text-amber-200">
                  Top-Up Terdeteksi di {item.walletLabel}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-300">
                  +
                  <span className="font-mono font-semibold text-amber-300">
                    {formatBtcOrSats(item.deltaBtc, displayUnit, hideBalances)}
                  </span>{" "}
                  (≈{" "}
                  {formatRawFiat(
                    item.estimatedFiat,
                    item.fiatCurrency,
                    hideBalances
                  )}
                  )
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => repo.dismissTopUp(item.id)}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              title="Abaikan"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => handleRecord(item)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-95"
            >
              <Check className="h-3.5 w-3.5" />
              Catat ke Jurnal DCA
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
