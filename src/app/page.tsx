"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Laptop,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AddWalletDrawer } from "@/components/AddWalletDrawer";
import { AppShell } from "@/components/AppShell";
import { HealthAlertBanner } from "@/components/HealthAlertBanner";
import { MilestoneTracker } from "@/components/MilestoneTracker";
import { ReceiveDrawer } from "@/components/ReceiveDrawer";
import { SavingsChart } from "@/components/SavingsChart";
import { TopUpDcaBanner } from "@/components/TopUpDcaBanner";
import { usePortfolioSync } from "@/hooks/usePortfolioSync";
import {
  formatBtcOrSats,
  formatFiat,
  formatHealthFactor,
  formatRawFiat,
  getHealthStatus,
  shortenAddress,
} from "@/lib/format";
import {
  getBucketAllocatedBtc,
  getBucketTargetUsd,
} from "@/lib/portfolio-helpers";

export default function DashboardPage() {
  const {
    wallets,
    goal,
    buckets,
    dcaEntries,
    snapshot,
    dailySnapshots,
    pendingTopUps,
    isSyncing,
    syncError,
    isOnline,
    isLiveConnected,
    syncNow,
    metrics,
  } = usePortfolioSync();

  const [addWalletOpen, setAddWalletOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);

  const {
    btcPriceUsd,
    usdToIdr,
    totalSpotBtc,
    totalCollateralBtc,
    totalGrossBtc,
    totalDebtUsd,
    netEquityBtc,
  } = metrics;

  const grossUsd = totalGrossBtc * btcPriceUsd;
  const netUsd = netEquityBtc * btcPriceUsd;
  const spotPct =
    totalGrossBtc > 0 ? Math.round((totalSpotBtc / totalGrossBtc) * 100) : 0;
  const collatPct = totalGrossBtc > 0 ? 100 - spotPct : 0;

  const goalProgressPct =
    goal.targetBtc > 0
      ? Math.min(100, (netEquityBtc / goal.targetBtc) * 100)
      : 0;

  const hfStatus = getHealthStatus(snapshot?.minHealthFactor ?? null);
  const activeBuckets = buckets.filter((b) => b.status !== "COMPLETED");

  return (
    <AppShell
      goal={goal}
      isSyncing={isSyncing}
      isOnline={isOnline}
      lastSyncedAt={snapshot?.timestamp}
      onSync={syncNow}
    >
      <div className="space-y-4">
        {syncError && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
            {syncError}
          </div>
        )}

        <HealthAlertBanner
          minHealthFactor={snapshot?.minHealthFactor}
          threshold={goal.hfAlertThreshold ?? 1.8}
          btcPriceUsd={btcPriceUsd}
          usdToIdr={usdToIdr}
          preferredFiat={goal.preferredFiat}
        />

        <TopUpDcaBanner
          pendingTopUps={pendingTopUps}
          displayUnit={goal.displayUnit}
          hideBalances={goal.hideBalances}
        />

        {goal.buyTargetIdr &&
          goal.buyTargetIdr > 0 &&
          btcPriceUsd > 0 &&
          btcPriceUsd * usdToIdr <= goal.buyTargetIdr && (
            <Link
              href="/goals"
              className="flex items-center justify-between rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300"
            >
              <span>
                <strong>Zona Beli BTC!</strong> Harga di bawah target Rp{" "}
                {goal.buyTargetIdr.toLocaleString("id-ID")}
              </span>
              <span className="font-semibold underline">Catat DCA →</span>
            </Link>
          )}

        {/* Hero Bitcoin Standard Card */}
        <section className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/30 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Net Bitcoin Equity
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-800/80 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
              {isLiveConnected && (
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
              )}
              1 BTC ={" "}
              {btcPriceUsd > 0
                ? formatFiat(btcPriceUsd, goal.preferredFiat, usdToIdr, false)
                : "Memuat..."}
            </span>
          </div>

          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <h1 className="font-mono text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
                {formatBtcOrSats(netEquityBtc, goal.displayUnit, goal.hideBalances)}
              </h1>
              <p className="mt-1 text-sm font-medium text-amber-400/90">
                ≈ {formatFiat(netUsd, goal.preferredFiat, usdToIdr, goal.hideBalances)}
              </p>
            </div>
            {wallets.length > 0 && (
              <button
                type="button"
                onClick={() => setReceiveOpen(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 active:scale-95"
              >
                <QrCode className="h-4 w-4" />
                Terima
              </button>
            )}
          </div>

          {/* Gross vs Debt summary */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-zinc-800/80 pt-4 text-xs">
            <div className="rounded-2xl bg-zinc-950/60 p-3">
              <span className="text-zinc-400">Gross BTC (Spot + Aave)</span>
              <p className="mt-1 font-mono font-semibold text-zinc-100">
                {formatBtcOrSats(totalGrossBtc, goal.displayUnit, goal.hideBalances)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                {formatFiat(grossUsd, goal.preferredFiat, usdToIdr, goal.hideBalances)}
              </p>
            </div>
            <div className="rounded-2xl bg-zinc-950/60 p-3">
              <span className="text-zinc-400">Hutang Aave</span>
              <p className="mt-1 font-mono font-semibold text-rose-300">
                {formatFiat(totalDebtUsd, goal.preferredFiat, usdToIdr, goal.hideBalances)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                USD: {goal.hideBalances ? "$••••" : `$${totalDebtUsd.toFixed(2)}`}
              </p>
            </div>
          </div>
        </section>

        {/* Empty State if no wallets */}
        {wallets.length === 0 && (
          <section className="rounded-3xl border border-dashed border-amber-500/40 bg-amber-500/5 p-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <Wallet className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-zinc-100">
              Belum Ada Wallet Dilacak
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Tambahkan alamat EVM watch-only (0x... atau .eth) untuk melacak
              saldo cbBTC, BTCB, dan posisi kolateral Aave V3.
            </p>
            <button
              type="button"
              onClick={() => setAddWalletOpen(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Tambah Wallet Pertama
            </button>
          </section>
        )}

        {/* Spot vs Collateral Risk Breakdown */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-200">
              Alokasi Risiko Tabungan
            </span>
            <span className="text-zinc-400">
              Spot {spotPct}% • Kolateral {collatPct}%
            </span>
          </div>

          <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="bg-emerald-400 transition-all"
              style={{ width: `${spotPct}%` }}
            />
            <div
              className="bg-amber-400 transition-all"
              style={{ width: `${collatPct}%` }}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-zinc-950/60 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="text-zinc-400">Spot / Cold</span>
              </div>
              <span className="font-mono font-medium text-zinc-100">
                {formatBtcOrSats(totalSpotBtc, goal.displayUnit, goal.hideBalances)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-zinc-950/60 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                <span className="text-zinc-400">Aave Collat</span>
              </div>
              <span className="font-mono font-medium text-zinc-100">
                {formatBtcOrSats(
                  totalCollateralBtc,
                  goal.displayUnit,
                  goal.hideBalances
                )}
              </span>
            </div>
          </div>
        </section>

        {/* Main Stacking Goal + Aave Quick Card */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/wallets"
            className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 transition hover:border-zinc-700"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <TrendingUp className="h-4 w-4 text-amber-400" />
                Target Utama BTC
              </span>
              <ArrowUpRight className="h-4 w-4 text-zinc-500" />
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-mono text-lg font-bold text-zinc-50">
                {goalProgressPct.toFixed(1)}%
              </span>
              <span className="font-mono text-xs text-zinc-400">
                Target:{" "}
                {formatBtcOrSats(goal.targetBtc, goal.displayUnit, false)}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-amber-500 transition-all"
                style={{ width: `${goalProgressPct}%` }}
              />
            </div>
          </Link>

          <Link
            href="/aave"
            className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 transition hover:border-zinc-700"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Kesehatan Aave V3
              </span>
              <ArrowUpRight className="h-4 w-4 text-zinc-500" />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div>
                <p className={`font-mono text-2xl font-bold ${hfStatus.colorClass}`}>
                  {formatHealthFactor(snapshot?.minHealthFactor ?? null)}
                </p>
                <p className="text-[11px] text-zinc-400">Min. Health Factor</p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${hfStatus.bgClass} ${hfStatus.colorClass}`}
              >
                {hfStatus.label}
              </span>
            </div>
          </Link>
        </div>

        {/* Savings Growth Chart */}
        <SavingsChart
          dailySnapshots={dailySnapshots}
          dcaEntries={dcaEntries}
          displayUnit={goal.displayUnit}
          preferredFiat={goal.preferredFiat}
          btcPriceUsd={btcPriceUsd}
          usdToIdr={usdToIdr}
          hideBalances={goal.hideBalances}
        />

        {/* Bitcoin Standard Milestones */}
        <MilestoneTracker
          netEquityBtc={netEquityBtc}
          displayUnit={goal.displayUnit}
          preferredFiat={goal.preferredFiat}
          btcPriceUsd={btcPriceUsd}
          usdToIdr={usdToIdr}
          hideBalances={goal.hideBalances}
        />

        {/* Active Savings Buckets (Pos Tujuan e.g. Beli Laptop) */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Pos Tujuan Tabungan
              </h2>
            </div>
            <Link
              href="/goals"
              className="text-xs font-medium text-amber-400 hover:text-amber-300"
            >
              Kelola →
            </Link>
          </div>

          {activeBuckets.length === 0 ? (
            <div className="mt-3 rounded-2xl bg-zinc-950/60 p-3.5 text-xs text-zinc-400">
              Belum ada pos tujuan khusus (misal: <em>Beli Laptop</em>).{" "}
              <Link href="/goals" className="font-medium text-amber-400 underline">
                Buat sekarang
              </Link>
              .
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {activeBuckets.slice(0, 3).map((bucket) => {
                const targetUsd = getBucketTargetUsd(
                  bucket,
                  btcPriceUsd,
                  usdToIdr
                );
                const alloc = getBucketAllocatedBtc(bucket, snapshot);
                const linkedWallet = bucket.walletId
                  ? wallets.find((w) => w.id === bucket.walletId)
                  : undefined;
                const allocatedUsd = alloc.btc * btcPriceUsd;
                const pct =
                  targetUsd > 0
                    ? Math.min(100, (allocatedUsd / targetUsd) * 100)
                    : 0;

                return (
                  <Link
                    key={bucket.id}
                    href="/goals"
                    className="block rounded-2xl bg-zinc-950/60 p-3 transition hover:bg-zinc-950"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-zinc-100">
                          {bucket.name}
                        </span>
                        {linkedWallet && (
                          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                            {shortenAddress(linkedWallet.address)}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-400">
                        {bucket.fundingMode === "AAVE_BORROW" && (
                          <Sparkles className="h-3 w-3" />
                        )}
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span>
                        {alloc.isOnChain ? "On-chain: " : "Alokasi: "}
                        {formatBtcOrSats(
                          alloc.btc,
                          goal.displayUnit,
                          goal.hideBalances
                        )}{" "}
                        <span className="text-zinc-500">
                          (≈{" "}
                          {formatFiat(
                            allocatedUsd,
                            goal.preferredFiat,
                            usdToIdr,
                            goal.hideBalances
                          )}
                          )
                        </span>
                      </span>
                      <span>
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
                            : formatRawFiat(
                                bucket.targetAmount,
                                bucket.targetCurrency,
                                false
                              )}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <AddWalletDrawer
        open={addWalletOpen}
        onOpenChange={setAddWalletOpen}
        onAdded={syncNow}
      />

      <ReceiveDrawer
        open={receiveOpen}
        onOpenChange={setReceiveOpen}
        wallets={wallets}
      />
    </AppShell>
  );
}
