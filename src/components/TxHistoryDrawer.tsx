"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, History, Loader2, Plus, RefreshCw } from "lucide-react";
import { DrawerModal } from "@/components/DrawerModal";
import { formatBtcOrSats, formatTimeHHMM } from "@/lib/format";
import { repo } from "@/lib/repo";
import { generateId } from "@/lib/utils";
import type { IncomingTxItem } from "@/app/api/tx-history/route";
import type {
  DcaEntry,
  DisplayUnit,
  FiatCurrency,
  TrackedWallet,
} from "@/types";

interface TxHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: TrackedWallet[];
  initialWalletId?: string;
  dcaEntries: DcaEntry[];
  btcPriceUsd: number;
  usdToIdr: number;
  preferredFiat: FiatCurrency;
  displayUnit: DisplayUnit;
  hideBalances: boolean;
}

export function TxHistoryDrawer({
  open,
  onOpenChange,
  wallets,
  initialWalletId,
  dcaEntries,
  btcPriceUsd,
  usdToIdr,
  preferredFiat,
  displayUnit,
  hideBalances,
}: TxHistoryDrawerProps) {
  const [selectedWalletId, setSelectedWalletId] = useState("");
  const [items, setItems] = useState<IncomingTxItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fiatOverrides, setFiatOverrides] = useState<Record<string, string>>(
    {}
  );
  const [savingHash, setSavingHash] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initialWalletId && wallets.some((w) => w.id === initialWalletId)) {
        setSelectedWalletId(initialWalletId);
      } else if (wallets.length > 0) {
        setSelectedWalletId(wallets[0].id);
      }
    }
  }, [open, initialWalletId, wallets]);

  const scanHistory = useCallback(
    async (walletId: string) => {
      const wallet = wallets.find((w) => w.id === walletId);
      if (!wallet) return;

      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/tx-history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            address: wallet.address,
            chains: wallet.chains,
            ownedAddresses: wallets.map((w) => w.address),
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || "Gagal memindai riwayat");
        }
        const data = await res.json();
        setItems(Array.isArray(data?.items) ? data.items : []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal memindai riwayat"
        );
      } finally {
        setLoading(false);
      }
    },
    [wallets]
  );

  useEffect(() => {
    if (open && selectedWalletId) {
      scanHistory(selectedWalletId);
    }
  }, [open, selectedWalletId, scanHistory]);

  const getDefaultFiat = (btcAmount: number) => {
    const usd = btcAmount * btcPriceUsd;
    return preferredFiat === "IDR"
      ? String(Math.round(usd * usdToIdr))
      : usd.toFixed(2);
  };

  const handleImportTx = async (tx: IncomingTxItem) => {
    setSavingHash(tx.txHash);
    try {
      const fiatStr =
        fiatOverrides[tx.txHash] ?? getDefaultFiat(tx.btcAmount);
      const fiatSpent = Math.max(0, Number(fiatStr) || 0);
      const pricePerBtc = tx.btcAmount > 0 ? fiatSpent / tx.btcAmount : 0;

      await repo.addDca({
        id: generateId(),
        date: tx.date,
        btcAmount: tx.btcAmount,
        fiatSpent,
        fiatCurrency: preferredFiat,
        pricePerBtc,
        walletId: selectedWalletId || undefined,
        txHash: tx.txHash,
        notes: `${tx.sourceLabel} (${tx.chainName})`,
        createdAt: tx.timestamp,
      });
    } finally {
      setSavingHash(null);
    }
  };

  const recordedHashes = new Set(
    dcaEntries.map((e) => e.txHash?.toLowerCase()).filter(Boolean)
  );

  return (
    <DrawerModal
      open={open}
      onOpenChange={onOpenChange}
      title="Scan Riwayat Transaksi Masuk"
      description="Impor transaksi cbBTC / BTCB masuk langsung ke Jurnal DCA per wallet."
    >
      {wallets.length === 0 ? (
        <div className="rounded-2xl bg-zinc-900 p-4 text-center text-xs text-zinc-400">
          Tambahkan minimal 1 wallet terlebih dahulu.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <select
              value={selectedWalletId}
              onChange={(e) => setSelectedWalletId(e.target.value)}
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => scanHistory(selectedWalletId)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin text-amber-400" : ""}`}
              />
              Scan
            </button>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {error}
            </p>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-xs text-zinc-400">
              <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
              <p className="mt-2">Memindai riwayat transaksi on-chain...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-5 text-center text-xs text-zinc-400">
              <History className="mx-auto h-6 w-6 text-zinc-500" />
              <p className="mt-2">
                Belum ditemukan transfer masuk cbBTC / BTCB terbaru untuk wallet
                ini.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((tx) => {
                const alreadyRecorded = recordedHashes.has(
                  tx.txHash.toLowerCase()
                );
                const fiatVal =
                  fiatOverrides[tx.txHash] ?? getDefaultFiat(tx.btcAmount);

                return (
                  <div
                    key={`${tx.chainId}-${tx.txHash}`}
                    className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-semibold text-zinc-100">
                            +
                            {formatBtcOrSats(
                              tx.btcAmount,
                              displayUnit,
                              hideBalances
                            )}
                          </span>
                          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                            {tx.chainName} • {tx.symbol}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              tx.sourceType === "TOPUP"
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-sky-500/15 text-sky-300"
                            }`}
                          >
                            {tx.sourceLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-400">
                          {tx.date} {formatTimeHHMM(tx.timestamp)} • Tx{" "}
                          {tx.txHash.slice(0, 8)}...
                          {tx.txHash.slice(-4)}
                        </p>
                      </div>
                    </div>

                    {alreadyRecorded ? (
                      <div className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        Sudah Dicatat di Jurnal
                      </div>
                    ) : (
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="flex flex-1 items-center rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
                          <span className="mr-1.5 text-[10px] text-zinc-500">
                            {preferredFiat}
                          </span>
                          <input
                            type="number"
                            step="any"
                            value={fiatVal}
                            onChange={(e) =>
                              setFiatOverrides((prev) => ({
                                ...prev,
                                [tx.txHash]: e.target.value,
                              }))
                            }
                            className="w-full bg-transparent font-mono text-xs text-zinc-100 focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={savingHash === tx.txHash}
                          onClick={() => handleImportTx(tx)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 py-2 text-[11px] font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-95 disabled:opacity-60"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Catat DCA
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </DrawerModal>
  );
}
