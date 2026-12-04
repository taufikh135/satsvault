"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Coins,
  History,
  Laptop,
  Pencil,
  Plus,
  QrCode,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDrawer } from "@/components/ConfirmDrawer";
import { DrawerModal } from "@/components/DrawerModal";
import { ReceiveDrawer } from "@/components/ReceiveDrawer";
import { TopUpDcaBanner } from "@/components/TopUpDcaBanner";
import { TxHistoryDrawer } from "@/components/TxHistoryDrawer";
import { usePortfolioSync } from "@/hooks/usePortfolioSync";
import { repo } from "@/lib/repo";
import {
  formatBtcOrSats,
  formatFiat,
  formatRawFiat,
  formatTimeHHMM,
  satsToBtc,
  shortenAddress,
} from "@/lib/format";
import {
  getBucketAllocatedBtc,
  getBucketTargetUsd,
} from "@/lib/portfolio-helpers";
import { generateId } from "@/lib/utils";
import type { DisplayUnit, FiatCurrency, SavingsBucket } from "@/types";

export default function GoalsAndDcaPage() {
  const {
    wallets,
    goal,
    buckets,
    dcaEntries,
    snapshot,
    pendingTopUps,
    isSyncing,
    isOnline,
    syncNow,
    metrics,
  } = usePortfolioSync();

  const [tab, setTab] = useState<"GOALS" | "DCA">("GOALS");
  const [dcaFilterWalletId, setDcaFilterWalletId] = useState<string>("ALL");
  const [bucketDrawerOpen, setBucketDrawerOpen] = useState(false);
  const [dcaDrawerOpen, setDcaDrawerOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [receiveWalletId, setReceiveWalletId] = useState<string | null>(null);
  const [bucketToDelete, setBucketToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [dcaToDelete, setDcaToDelete] = useState<{
    id: string;
    label: string;
  } | null>(null);

  // Bucket Form State
  const [editingBucketId, setEditingBucketId] = useState<string | null>(null);
  const [bucketName, setBucketName] = useState("");
  const [bucketTarget, setBucketTarget] = useState("");
  const [bucketCurrency, setBucketCurrency] = useState<
    FiatCurrency | DisplayUnit
  >("IDR");
  const [bucketMode, setBucketMode] = useState<"SPOT_SAVE" | "AAVE_BORROW">(
    "SPOT_SAVE"
  );
  const [bucketAllocated, setBucketAllocated] = useState("");
  const [bucketWalletId, setBucketWalletId] = useState("");
  const [bucketNewAddress, setBucketNewAddress] = useState("");
  const [bucketSaving, setBucketSaving] = useState(false);
  const [bucketError, setBucketError] = useState<string | null>(null);

  // DCA Form State
  const [dcaType, setDcaType] = useState<"BUY" | "SELL">("BUY");
  const [dcaDate, setDcaDate] = useState("");
  const [dcaTime, setDcaTime] = useState("12:00");
  useEffect(() => {
    const now = new Date();
    setDcaDate(now.toISOString().split("T")[0]);
    setDcaTime(now.toTimeString().slice(0, 5));
  }, []);
  const [dcaInputUnit, setDcaInputUnit] = useState<"BTC" | "SATS">("SATS");
  const [dcaAmountInput, setDcaAmountInput] = useState("");
  const [dcaFiatSpent, setDcaFiatSpent] = useState("");
  const [dcaCurrency, setDcaCurrency] = useState<FiatCurrency>("IDR");
  const [dcaWalletId, setDcaWalletId] = useState("");
  const [dcaBucketId, setDcaBucketId] = useState("");
  const [dcaNotes, setDcaNotes] = useState("");

  const { btcPriceUsd, usdToIdr } = metrics;

  const filteredDcaEntries = useMemo(() => {
    if (dcaFilterWalletId === "ALL") return dcaEntries;
    if (dcaFilterWalletId === "UNASSIGNED") {
      return dcaEntries.filter((e) => !e.walletId);
    }
    return dcaEntries.filter((e) => e.walletId === dcaFilterWalletId);
  }, [dcaEntries, dcaFilterWalletId]);

  const dcaSummary = useMemo(() => {
    const chronological = [...filteredDcaEntries].sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : a.createdAt - b.createdAt
    );

    let totalBtc = 0;
    let remainingCostUsd = 0;
    let realizedPnlUsd = 0;

    for (const entry of chronological) {
      const fiatUsd =
        entry.fiatCurrency === "IDR"
          ? entry.fiatSpent / usdToIdr
          : entry.fiatSpent;

      if (entry.type === "SELL") {
        const avgCost = totalBtc > 0 ? remainingCostUsd / totalBtc : 0;
        const soldBtc = Math.min(totalBtc, entry.btcAmount);
        const costBasisSold = soldBtc * avgCost;
        realizedPnlUsd += fiatUsd - costBasisSold;
        totalBtc = Math.max(0, totalBtc - entry.btcAmount);
        remainingCostUsd = Math.max(0, remainingCostUsd - costBasisSold);
      } else {
        totalBtc += entry.btcAmount;
        remainingCostUsd += fiatUsd;
      }
    }

    const avgPriceUsd = totalBtc > 0 ? remainingCostUsd / totalBtc : 0;
    const currentValueUsd = totalBtc * btcPriceUsd;
    const pnlUsd = currentValueUsd - remainingCostUsd;
    const pnlPct =
      remainingCostUsd > 0 ? (pnlUsd / remainingCostUsd) * 100 : 0;

    return {
      totalBtc,
      remainingCostUsd,
      avgPriceUsd,
      currentValueUsd,
      pnlUsd,
      pnlPct,
      realizedPnlUsd,
    };
  }, [filteredDcaEntries, btcPriceUsd, usdToIdr]);

  const openCreateBucket = () => {
    setEditingBucketId(null);
    setBucketName("");
    setBucketTarget("");
    setBucketCurrency("IDR");
    setBucketMode("SPOT_SAVE");
    setBucketAllocated("");
    setBucketWalletId("");
    setBucketNewAddress("");
    setBucketError(null);
    setBucketDrawerOpen(true);
  };

  const openEditBucket = (bucket: SavingsBucket) => {
    setEditingBucketId(bucket.id);
    setBucketName(bucket.name);
    setBucketTarget(String(bucket.targetAmount));
    setBucketCurrency(bucket.targetCurrency);
    setBucketMode(bucket.fundingMode);
    setBucketAllocated(String(bucket.allocatedBtc));
    setBucketWalletId(bucket.walletId ?? "");
    setBucketNewAddress("");
    setBucketError(null);
    setBucketDrawerOpen(true);
  };

  const handleSaveBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    setBucketError(null);
    const targetNum = Number(bucketTarget);
    if (!bucketName.trim() || !(targetNum > 0)) return;

    setBucketSaving(true);
    try {
      let finalWalletId: string | undefined = bucketWalletId || undefined;
      const trimmedNewAddr = bucketNewAddress.trim();
      let addedNewWallet = false;

      if (trimmedNewAddr) {
        let resolvedAddress = trimmedNewAddr;
        if (!/^0x[a-fA-F0-9]{40}$/.test(trimmedNewAddr)) {
          const res = await fetch(
            `/api/resolve-ens?input=${encodeURIComponent(trimmedNewAddr)}`
          );
          if (!res.ok) {
            throw new Error("Alamat EVM atau ENS tidak valid.");
          }
          const data = await res.json();
          resolvedAddress = data.address;
        }

        const existing = wallets.find(
          (w) => w.address.toLowerCase() === resolvedAddress.toLowerCase()
        );
        if (existing) {
          finalWalletId = existing.id;
        } else {
          const newWalletId = generateId();
          await repo.addWallet({
            id: newWalletId,
            address: resolvedAddress as `0x${string}`,
            label: `Goal: ${bucketName.trim()}`,
            chains: [8453, 56, 1, 42161],
            createdAt: Date.now(),
          });
          finalWalletId = newWalletId;
          addedNewWallet = true;
        }
      }

      const payload = {
        name: bucketName.trim(),
        targetAmount: targetNum,
        targetCurrency: bucketCurrency,
        allocatedBtc: Math.max(0, Number(bucketAllocated) || 0),
        walletId: finalWalletId,
        fundingMode: bucketMode,
      };

      if (editingBucketId) {
        await repo.updateBucket(editingBucketId, payload);
      } else {
        await repo.addBucket({
          id: generateId(),
          ...payload,
          status: "ACTIVE",
          createdAt: Date.now(),
        });
      }

      setEditingBucketId(null);
      setBucketName("");
      setBucketTarget("");
      setBucketAllocated("");
      setBucketWalletId("");
      setBucketNewAddress("");
      setBucketDrawerOpen(false);

      if (addedNewWallet) {
        syncNow();
      }
    } catch (err) {
      setBucketError(
        err instanceof Error ? err.message : "Gagal menyimpan pos tujuan"
      );
    } finally {
      setBucketSaving(false);
    }
  };

  const handleAddDca = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = Number(dcaAmountInput);
    const fiatNum = Number(dcaFiatSpent);
    if (!(rawAmount > 0) || !(fiatNum >= 0)) return;

    const btcAmount =
      dcaInputUnit === "SATS" ? satsToBtc(rawAmount) : rawAmount;
    const pricePerBtc = btcAmount > 0 ? fiatNum / btcAmount : 0;
    const parsedTs = new Date(`${dcaDate}T${dcaTime || "00:00"}:00`).getTime();
    const createdAt = Number.isFinite(parsedTs) ? parsedTs : Date.now();

    await repo.addDca({
      id: generateId(),
      date: dcaDate,
      type: dcaType,
      btcAmount,
      fiatSpent: fiatNum,
      fiatCurrency: dcaCurrency,
      pricePerBtc,
      walletId: dcaWalletId || undefined,
      bucketId: dcaBucketId || undefined,
      notes: dcaNotes.trim() || undefined,
      createdAt,
    });

    setDcaAmountInput("");
    setDcaFiatSpent("");
    setDcaNotes("");
    setDcaDrawerOpen(false);
  };

  return (
    <AppShell
      goal={goal}
      isSyncing={isSyncing}
      isOnline={isOnline}
      lastSyncedAt={snapshot?.timestamp}
      onSync={syncNow}
    >
      <div className="space-y-4">
        <TopUpDcaBanner
          pendingTopUps={pendingTopUps}
          displayUnit={goal.displayUnit}
          hideBalances={goal.hideBalances}
        />

        {/* Sub-tab Switcher */}
        <div className="grid grid-cols-2 rounded-2xl border border-zinc-800 bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setTab("GOALS")}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === "GOALS"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Pos Tujuan ({buckets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("DCA")}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === "DCA"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Jurnal DCA ({dcaEntries.length})
          </button>
        </div>

        {tab === "GOALS" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-400">
                Pisahkan tabungan untuk kebutuhan spesifik (misal: Beli Laptop).
              </p>
              <button
                type="button"
                onClick={openCreateBucket}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Tujuan Baru
              </button>
            </div>

            {buckets.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 p-6 text-center">
                <Laptop className="mx-auto h-8 w-8 text-amber-400/80" />
                <p className="mt-2 text-sm font-medium text-zinc-200">
                  Belum ada pos tujuan
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Buat pos tujuan seperti &ldquo;Beli Laptop&rdquo; dan pantau
                  progresnya dalam BTC/Sats maupun IDR.
                </p>
              </div>
            ) : (
              buckets.map((bucket) => {
                const targetUsd = getBucketTargetUsd(
                  bucket,
                  btcPriceUsd,
                  usdToIdr
                );
                const targetBtcEq =
                  btcPriceUsd > 0 ? targetUsd / btcPriceUsd : 0;
                const alloc = getBucketAllocatedBtc(bucket, snapshot);
                const linkedWallet = bucket.walletId
                  ? wallets.find((w) => w.id === bucket.walletId)
                  : undefined;
                const allocatedUsd = alloc.btc * btcPriceUsd;
                const pct =
                  targetUsd > 0
                    ? Math.min(100, (allocatedUsd / targetUsd) * 100)
                    : 0;
                // Collateral needed in BTC for Aave HF = 2.0 (at 78% threshold)
                const neededCollateralBtcForAave =
                  btcPriceUsd > 0 ? (targetUsd * 2.0) / 0.78 / btcPriceUsd : 0;

                return (
                  <div
                    key={bucket.id}
                    className={`rounded-3xl border p-4 ${
                      bucket.status === "COMPLETED"
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-zinc-800 bg-zinc-900/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-zinc-100">
                            {bucket.name}
                          </h3>
                          {linkedWallet && (
                            <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                              {shortenAddress(linkedWallet.address)}
                            </span>
                          )}
                          {bucket.fundingMode === "AAVE_BORROW" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                              <Sparkles className="h-2.5 w-2.5" /> Pinjam Aave
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          Target:{" "}
                          {bucket.targetCurrency === "BTC"
                            ? formatBtcOrSats(
                                bucket.targetAmount,
                                goal.displayUnit,
                                false
                              )
                            : bucket.targetCurrency === "SATS"
                              ? formatBtcOrSats(
                                  bucket.targetAmount / 100_000_000,
                                  goal.displayUnit,
                                  false
                                )
                              : `${formatRawFiat(
                                  bucket.targetAmount,
                                  bucket.targetCurrency,
                                  false
                                )} (≈ ${formatBtcOrSats(
                                  targetBtcEq,
                                  goal.displayUnit,
                                  false
                                )})`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        {linkedWallet && (
                          <button
                            type="button"
                            onClick={() => setReceiveWalletId(linkedWallet.id)}
                            className="rounded-lg p-1.5 text-amber-400 hover:bg-zinc-800"
                            title="Terima crypto ke alamat tujuan ini"
                          >
                            <QrCode className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditBucket(bucket)}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-amber-400"
                          title="Edit pos tujuan"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            repo.updateBucket(bucket.id, {
                              status:
                                bucket.status === "COMPLETED"
                                  ? "ACTIVE"
                                  : "COMPLETED",
                            })
                          }
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-emerald-400"
                          title="Tandai selesai"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBucketToDelete({
                              id: bucket.id,
                              name: bucket.name,
                            })
                          }
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-rose-400"
                          title="Hapus pos tujuan"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono text-zinc-200">
                            {alloc.isOnChain ? "On-chain: " : ""}
                            {formatBtcOrSats(
                              alloc.btc,
                              goal.displayUnit,
                              goal.hideBalances
                            )}
                          </span>
                          <span className="ml-1.5 text-[11px] text-zinc-400">
                            (≈{" "}
                            {formatFiat(
                              allocatedUsd,
                              goal.preferredFiat,
                              usdToIdr,
                              goal.hideBalances
                            )}
                            )
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-amber-400">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {bucket.fundingMode === "AAVE_BORROW" && (
                      <div className="mt-3 rounded-xl bg-zinc-950/70 px-3 py-2 text-[11px] text-zinc-400">
                        Simulasi Pinjam Aave (HF ≥ 2.0): butuh kolateral{" "}
                        <span className="font-mono font-semibold text-amber-300">
                          {formatBtcOrSats(
                            neededCollateralBtcForAave,
                            goal.displayUnit,
                            false
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Wallet Filter Chips for Per-Wallet DCA */}
            {wallets.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setDcaFilterWalletId("ALL")}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    dcaFilterWalletId === "ALL"
                      ? "border-amber-500 bg-amber-500/15 text-amber-300"
                      : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Semua Wallet
                </button>
                {wallets.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setDcaFilterWalletId(w.id)}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      dcaFilterWalletId === w.id
                        ? "border-amber-500 bg-amber-500/15 text-amber-300"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            )}

            {/* DCA Summary Card */}
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                  <Coins className="h-4 w-4 text-amber-400" />
                  Ringkasan Jurnal DCA
                </span>
                <div className="flex items-center gap-1.5">
                  {wallets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistoryDrawerOpen(true)}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 active:scale-95"
                    >
                      <History className="h-3.5 w-3.5 text-amber-400" />
                      Scan Riwayat
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        dcaFilterWalletId !== "ALL" &&
                        dcaFilterWalletId !== "UNASSIGNED"
                      ) {
                        setDcaWalletId(dcaFilterWalletId);
                      }
                      setDcaDrawerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-95"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Catat Beli / Jual
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-2xl bg-zinc-950/60 p-3">
                  <span className="text-zinc-400">Total Akumulasi</span>
                  <p className="mt-1 font-mono font-semibold text-zinc-100">
                    {formatBtcOrSats(
                      dcaSummary.totalBtc,
                      goal.displayUnit,
                      goal.hideBalances
                    )}
                  </p>
                </div>
                <div className="rounded-2xl bg-zinc-950/60 p-3">
                  <span className="text-zinc-400">Avg. Buy Price</span>
                  <p className="mt-1 font-mono font-semibold text-zinc-100">
                    {dcaSummary.avgPriceUsd > 0
                      ? formatFiat(
                          dcaSummary.avgPriceUsd,
                          goal.preferredFiat,
                          usdToIdr,
                          false
                        )
                      : "-"}
                  </p>
                </div>
                <div className="col-span-2 flex items-center justify-between rounded-2xl bg-zinc-950/60 px-3 py-2.5">
                  <span className="text-zinc-400">Unrealized PnL (Tersisa)</span>
                  <p
                    className={`font-mono font-semibold ${
                      dcaSummary.pnlUsd >= 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {dcaSummary.pnlUsd >= 0 ? "+" : ""}
                    {formatFiat(
                      dcaSummary.pnlUsd,
                      goal.preferredFiat,
                      usdToIdr,
                      goal.hideBalances
                    )}{" "}
                    ({dcaSummary.pnlPct.toFixed(1)}%)
                  </p>
                </div>
                {dcaSummary.realizedPnlUsd !== 0 && (
                  <div className="col-span-2 flex items-center justify-between rounded-2xl bg-zinc-950/60 px-3 py-2.5">
                    <span className="text-zinc-400">Realized PnL (Terjual)</span>
                    <p
                      className={`font-mono font-semibold ${
                        dcaSummary.realizedPnlUsd >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      {dcaSummary.realizedPnlUsd >= 0 ? "+" : ""}
                      {formatFiat(
                        dcaSummary.realizedPnlUsd,
                        goal.preferredFiat,
                        usdToIdr,
                        goal.hideBalances
                      )}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* DCA Entries */}
            {filteredDcaEntries.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 p-6 text-center text-xs text-zinc-400">
                Belum ada catatan pembelian/tabungan BTC
                {dcaFilterWalletId !== "ALL" ? " untuk wallet ini" : ""}. Klik{" "}
                <strong className="text-amber-400">Catat Beli</strong> untuk
                mulai mencatat.
              </div>
            ) : (
              filteredDcaEntries.map((entry) => {
                const entryWallet = entry.walletId
                  ? wallets.find((w) => w.id === entry.walletId)
                  : undefined;
                const isSell = entry.type === "SELL";
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p
                          className={`font-mono font-semibold ${
                            isSell ? "text-rose-300" : "text-emerald-300"
                          }`}
                        >
                          {isSell ? "-" : "+"}
                          {formatBtcOrSats(
                            entry.btcAmount,
                            goal.displayUnit,
                            goal.hideBalances
                          )}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            isSell
                              ? "bg-rose-500/15 text-rose-300"
                              : "bg-emerald-500/15 text-emerald-300"
                          }`}
                        >
                          {isSell ? "Jual" : "Beli"}
                        </span>
                        {entryWallet && (
                          <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                            {entryWallet.label}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {entry.date} {formatTimeHHMM(entry.createdAt)} •{" "}
                        {isSell ? "Hasil Jual" : "Modal"}{" "}
                        {formatRawFiat(
                          entry.fiatSpent,
                          entry.fiatCurrency,
                          goal.hideBalances
                        )}
                      </p>
                      {entry.notes && (
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDcaToDelete({
                          id: entry.id,
                          label: `${isSell ? "Jual" : "Beli"} ${formatBtcOrSats(entry.btcAmount, goal.displayUnit, goal.hideBalances)} (${entry.date})`,
                        })
                      }
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Drawer: Add / Edit Pos Tujuan */}
      <DrawerModal
        open={bucketDrawerOpen}
        onOpenChange={setBucketDrawerOpen}
        title={editingBucketId ? "Edit Pos Tujuan" : "Buat Pos Tujuan Baru"}
        description="Misalnya: Beli Laptop, Dana Darurat, atau Upgrade Gear."
      >
        <form onSubmit={handleSaveBucket} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Nama Tujuan
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Beli Laptop"
              value={bucketName}
              onChange={(e) => setBucketName(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Target Nominal
              </label>
              <input
                type="number"
                step="any"
                required
                placeholder="25000000"
                value={bucketTarget}
                onChange={(e) => setBucketTarget(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Mata Uang
              </label>
              <select
                value={bucketCurrency}
                onChange={(e) =>
                  setBucketCurrency(
                    e.target.value as FiatCurrency | DisplayUnit
                  )
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="IDR">IDR</option>
                <option value="USD">USD</option>
                <option value="BTC">BTC</option>
                <option value="SATS">SATS</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-3">
            <label className="block text-xs font-medium text-zinc-300">
              Alamat HD Wallet Khusus Tujuan Ini
            </label>
            {wallets.length > 0 && (
              <select
                value={bucketWalletId}
                onChange={(e) => {
                  setBucketWalletId(e.target.value);
                  if (e.target.value) setBucketNewAddress("");
                }}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="">-- Pilih Wallet Tersimpan / Manual --</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label} ({shortenAddress(w.address)})
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              placeholder="Atau tempel alamat 0x... / .eth baru untuk goal ini"
              value={bucketNewAddress}
              onChange={(e) => {
                setBucketNewAddress(e.target.value);
                if (e.target.value) setBucketWalletId("");
              }}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
            />
            <p className="text-[11px] text-zinc-500">
              Jika dihubungkan ke address wallet, saldo cbBTC/BTCB &amp; Aave
              address tersebut otomatis menjadi progres tujuan ini.
            </p>
          </div>

          {!bucketWalletId && !bucketNewAddress && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Alokasi BTC Manual (opsional)
              </label>
              <input
                type="number"
                step="any"
                placeholder="0.005"
                value={bucketAllocated}
                onChange={(e) => setBucketAllocated(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          )}

          {bucketError && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {bucketError}
            </p>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Strategi Pendanaan
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBucketMode("SPOT_SAVE")}
                className={`rounded-xl border px-3 py-2.5 text-xs font-medium ${
                  bucketMode === "SPOT_SAVE"
                    ? "border-amber-500/60 bg-amber-500/10 text-amber-300"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400"
                }`}
              >
                Nabung Spot BTC
              </button>
              <button
                type="button"
                onClick={() => setBucketMode("AAVE_BORROW")}
                className={`rounded-xl border px-3 py-2.5 text-xs font-medium ${
                  bucketMode === "AAVE_BORROW"
                    ? "border-amber-500/60 bg-amber-500/10 text-amber-300"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400"
                }`}
              >
                Pinjam via Aave
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={bucketSaving}
            className="w-full rounded-xl bg-amber-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
          >
            {bucketSaving
              ? "Menyimpan..."
              : editingBucketId
                ? "Simpan Perubahan"
                : "Simpan Pos Tujuan"}
          </button>
        </form>
      </DrawerModal>

      {/* Drawer: Add DCA Entry */}
      <DrawerModal
        open={dcaDrawerOpen}
        onOpenChange={setDcaDrawerOpen}
        title="Catat Transaksi BTC"
        description="Catat pembelian (DCA) atau penjualan BTC untuk menghitung Average Cost & PnL."
      >
        <form onSubmit={handleAddDca} className="space-y-4">
          <div className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setDcaType("BUY")}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                dcaType === "BUY"
                  ? "bg-emerald-500 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Beli (DCA)
            </button>
            <button
              type="button"
              onClick={() => setDcaType("SELL")}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                dcaType === "SELL"
                  ? "bg-rose-500 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Jual (Cairkan)
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={dcaDate}
                onChange={(e) => setDcaDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Jam
              </label>
              <input
                type="time"
                required
                value={dcaTime}
                onChange={(e) => setDcaTime(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Unit Input
              </label>
              <select
                value={dcaInputUnit}
                onChange={(e) =>
                  setDcaInputUnit(e.target.value as "BTC" | "SATS")
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="SATS">Sats</option>
                <option value="BTC">BTC</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Jumlah ({dcaInputUnit})
            </label>
            <input
              type="number"
              step="any"
              required
              placeholder={dcaInputUnit === "SATS" ? "100000" : "0.001"}
              value={dcaAmountInput}
              onChange={(e) => setDcaAmountInput(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                {dcaType === "SELL"
                  ? "Total Uang Hasil Jual"
                  : "Total Modal Keluar"}
              </label>
              <input
                type="number"
                step="any"
                required
                placeholder="1500000"
                value={dcaFiatSpent}
                onChange={(e) => setDcaFiatSpent(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Kurs
              </label>
              <select
                value={dcaCurrency}
                onChange={(e) => setDcaCurrency(e.target.value as FiatCurrency)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="IDR">IDR</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          {buckets.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Masukkan ke Pos Tujuan (opsional)
              </label>
              <select
                value={dcaBucketId}
                onChange={(e) => setDcaBucketId(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="">-- Tabungan Utama --</option>
                {buckets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {wallets.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Wallet Tujuan (opsional)
              </label>
              <select
                value={dcaWalletId}
                onChange={(e) => setDcaWalletId(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="">-- Pilih Wallet --</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Catatan (opsional)
            </label>
            <input
              type="text"
              placeholder="Misal: Beli mingguan via Base"
              value={dcaNotes}
              onChange={(e) => setDcaNotes(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-amber-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
          >
            Simpan Catatan DCA
          </button>
        </form>
      </DrawerModal>

      <ReceiveDrawer
        open={Boolean(receiveWalletId)}
        onOpenChange={(open) => {
          if (!open) setReceiveWalletId(null);
        }}
        wallets={wallets}
        initialWalletId={receiveWalletId ?? undefined}
      />

      <TxHistoryDrawer
        open={historyDrawerOpen}
        onOpenChange={setHistoryDrawerOpen}
        wallets={wallets}
        initialWalletId={
          dcaFilterWalletId !== "ALL" && dcaFilterWalletId !== "UNASSIGNED"
            ? dcaFilterWalletId
            : undefined
        }
        dcaEntries={dcaEntries}
        btcPriceUsd={btcPriceUsd}
        usdToIdr={usdToIdr}
        preferredFiat={goal.preferredFiat}
        displayUnit={goal.displayUnit}
        hideBalances={goal.hideBalances}
      />

      <ConfirmDrawer
        open={Boolean(bucketToDelete)}
        onOpenChange={(open) => {
          if (!open) setBucketToDelete(null);
        }}
        title="Hapus Pos Tujuan?"
        description={`Yakin ingin menghapus pos tujuan "${bucketToDelete?.name ?? ""}"?`}
        onConfirm={async () => {
          if (bucketToDelete) {
            await repo.deleteBucket(bucketToDelete.id);
          }
        }}
      />

      <ConfirmDrawer
        open={Boolean(dcaToDelete)}
        onOpenChange={(open) => {
          if (!open) setDcaToDelete(null);
        }}
        title="Hapus Catatan DCA?"
        description={`Yakin ingin menghapus catatan "${dcaToDelete?.label ?? ""}" dari Jurnal DCA?`}
        onConfirm={async () => {
          if (dcaToDelete) {
            await repo.deleteDca(dcaToDelete.id);
          }
        }}
      />
    </AppShell>
  );
}
