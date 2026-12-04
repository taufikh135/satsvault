"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Calculator,
  ShieldAlert,
  Sliders,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DeleveragingPlanner } from "@/components/DeleveragingPlanner";
import { HealthAlertBanner } from "@/components/HealthAlertBanner";
import { usePortfolioSync } from "@/hooks/usePortfolioSync";
import { repo } from "@/lib/repo";
import {
  formatBtcOrSats,
  formatFiat,
  formatHealthFactor,
  getHealthStatus,
  shortenAddress,
} from "@/lib/format";

export default function AavePage() {
  const { goal, snapshot, isSyncing, isOnline, syncNow, metrics } =
    usePortfolioSync();

  const [aaveTab, setAaveTab] = useState<"MONITOR" | "SIMULATOR" | "KALKULATOR">(
    "MONITOR"
  );
  const [priceChangePct, setPriceChangePct] = useState(0);
  const [addCollateralBtc, setAddCollateralBtc] = useState(0);
  const [repayDebtUsd, setRepayDebtUsd] = useState(0);
  const [draftThreshold, setDraftThreshold] = useState<number>(
    goal.hfAlertThreshold ?? 1.8
  );
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [thresholdSaved, setThresholdSaved] = useState(false);
  const [positionPrincipalDrafts, setPositionPrincipalDrafts] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    setDraftThreshold(goal.hfAlertThreshold ?? 1.8);
  }, [goal.hfAlertThreshold]);

  const { btcPriceUsd, usdToIdr, totalCollateralBtc, totalDebtUsd } = metrics;
  const baseCollateralUsd = snapshot?.totalAaveCollateralUsd ?? 0;
  const liqThreshold = snapshot?.weightedLiquidationThreshold ?? 0.78;

  const baseHf =
    totalDebtUsd > 0.01
      ? (baseCollateralUsd * liqThreshold) / totalDebtUsd
      : null;

  const baseLiqBtcPrice =
    baseHf && baseHf > 0 ? btcPriceUsd / baseHf : null;

  const simulation = useMemo(() => {
    const simBtcPrice = Math.max(1000, btcPriceUsd * (1 + priceChangePct / 100));
    const addedCollatUsd = addCollateralBtc * simBtcPrice;
    const scaledExistingCollatUsd =
      baseCollateralUsd * (1 + priceChangePct / 100);
    const simCollateralUsd = Math.max(0, scaledExistingCollatUsd + addedCollatUsd);
    const simDebtUsd = Math.max(0, totalDebtUsd - repayDebtUsd);

    const simHf =
      simDebtUsd > 0.01
        ? (simCollateralUsd * liqThreshold) / simDebtUsd
        : null;

    const simLiqPrice =
      simHf && simHf > 0 ? simBtcPrice / simHf : null;

    return {
      simBtcPrice,
      simCollateralUsd,
      simDebtUsd,
      simHf,
      simLiqPrice,
    };
  }, [
    btcPriceUsd,
    priceChangePct,
    addCollateralBtc,
    repayDebtUsd,
    baseCollateralUsd,
    totalDebtUsd,
    liqThreshold,
  ]);

  const baseStatus = getHealthStatus(baseHf);
  const simStatus = getHealthStatus(simulation.simHf);

  const activeAavePositions =
    snapshot?.wallets.flatMap((w) =>
      w.chains
        .filter(
          (c) =>
            c.aaveCollateralBtc > 0 ||
            c.aaveTotalCollateralUsd > 0 ||
            c.aaveTotalDebtUsd > 0
        )
        .map((c) => ({ wallet: w, chain: c }))
    ) ?? [];

  return (
    <AppShell
      goal={goal}
      isSyncing={isSyncing}
      isOnline={isOnline}
      lastSyncedAt={snapshot?.timestamp}
      onSync={syncNow}
    >
      <div className="space-y-4">
        <HealthAlertBanner
          minHealthFactor={snapshot?.minHealthFactor}
          threshold={goal.hfAlertThreshold ?? 1.8}
          btcPriceUsd={btcPriceUsd}
          usdToIdr={usdToIdr}
          preferredFiat={goal.preferredFiat}
          showAaveLink={false}
        />

        {/* Sub-tab Switcher */}
        <div className="grid grid-cols-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-1">
          {(
            [
              { id: "MONITOR", label: "Monitor" },
              { id: "SIMULATOR", label: "Simulator" },
              { id: "KALKULATOR", label: "Kalkulator" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAaveTab(item.id)}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                aaveTab === item.id
                  ? "bg-amber-500 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {aaveTab === "MONITOR" && (
          <>
            {/* Aave Summary Card */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-400" />
              <h1 className="text-base font-bold text-zinc-50">
                Monitor Kolateral Aave V3
              </h1>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${baseStatus.bgClass} ${baseStatus.colorClass}`}
            >
              {baseStatus.label}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-zinc-950/70 p-3.5">
              <span className="text-[11px] text-zinc-400">Health Factor</span>
              <p className={`mt-1 font-mono text-2xl font-bold ${baseStatus.colorClass}`}>
                {formatHealthFactor(baseHf)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Liq. Threshold {(liqThreshold * 100).toFixed(0)}%
              </p>
            </div>

            <div className="rounded-2xl bg-zinc-950/70 p-3.5">
              <span className="text-[11px] text-zinc-400">
                Estimasi Harga Likuidasi
              </span>
              <p className="mt-1 font-mono text-lg font-bold text-rose-300">
                {baseLiqBtcPrice
                  ? formatFiat(
                      baseLiqBtcPrice,
                      goal.preferredFiat,
                      usdToIdr,
                      false
                    )
                  : "Tidak Ada"}
              </p>
              {baseLiqBtcPrice && (
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  -${Math.max(0, btcPriceUsd - baseLiqBtcPrice).toFixed(0)} dari
                  harga kini
                </p>
              )}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-zinc-950/50 px-3 py-2.5">
              <span className="text-zinc-400">Kolateral BTC</span>
              <p className="mt-0.5 font-mono font-semibold text-zinc-100">
                {formatBtcOrSats(
                  totalCollateralBtc,
                  goal.displayUnit,
                  goal.hideBalances
                )}
              </p>
              <p className="text-[11px] text-zinc-500">
                {formatFiat(
                  baseCollateralUsd,
                  goal.preferredFiat,
                  usdToIdr,
                  goal.hideBalances
                )}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-950/50 px-3 py-2.5">
              <span className="text-zinc-400">Total Pinjaman</span>
              <p className="mt-0.5 font-mono font-semibold text-rose-300">
                {goal.hideBalances ? "$••••" : `$${totalDebtUsd.toFixed(2)}`}
              </p>
              <p className="text-[11px] text-zinc-500">
                {formatFiat(
                  totalDebtUsd,
                  goal.preferredFiat,
                  usdToIdr,
                  goal.hideBalances
                )}
              </p>
            </div>
          </div>

          {/* Borrow Cost Summary */}
          <div className="mt-3 flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-3.5 py-2.5 text-xs">
            <div>
              <span className="text-zinc-400">Estimasi Bunga Pinjaman</span>
              <p className="text-[11px] text-zinc-500">
                Rata-rata Borrow APY:{" "}
                <span className="font-mono text-amber-300">
                  {(snapshot?.avgBorrowApyPct ?? 0).toFixed(2)}%
                </span>
                /thn
              </p>
            </div>
            <div className="text-right">
              <span className="font-mono font-semibold text-zinc-100">
                {formatFiat(
                  snapshot?.estimatedMonthlyBorrowCostUsd ?? 0,
                  goal.preferredFiat,
                  usdToIdr,
                  goal.hideBalances
                )}
              </span>
              <p className="text-[10px] text-zinc-500">per bulan</p>
            </div>
          </div>
        </section>

            {/* Custom Health Factor Alert Threshold */}
            <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-amber-400" />
                  <span className="text-xs font-semibold text-zinc-200">
                    Batas Peringatan Health Factor
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-amber-400">
                  &lt; {draftThreshold.toFixed(2)}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <input
                  type="range"
                  min={1.2}
                  max={3.0}
                  step={0.1}
                  value={draftThreshold}
                  onChange={(e) => {
                    setDraftThreshold(Number(e.target.value));
                    setThresholdSaved(false);
                  }}
                  className="flex-1 accent-amber-500"
                />
                <button
                  type="button"
                  disabled={
                    savingThreshold ||
                    draftThreshold === (goal.hfAlertThreshold ?? 1.8)
                  }
                  onClick={async () => {
                    setSavingThreshold(true);
                    await repo.updateGoal({ hfAlertThreshold: draftThreshold });
                    setSavingThreshold(false);
                    setThresholdSaved(true);
                    setTimeout(() => setThresholdSaved(false), 2000);
                  }}
                  className="shrink-0 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-95 disabled:opacity-50"
                >
                  {savingThreshold
                    ? "Menyimpan..."
                    : thresholdSaved
                      ? "Tersimpan!"
                      : "Simpan"}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Banner peringatan otomatis muncul di Dashboard &amp; halaman Aave
                jika Health Factor turun di bawah batas ini.
              </p>
            </section>

        {/* Per-Chain Aave Positions */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Rincian Posisi per Jaringan
          </h2>

          {activeAavePositions.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs text-zinc-400">
              <div className="flex items-center gap-2 text-zinc-300">
                <AlertTriangle className="h-4 w-4 text-zinc-500" />
                <span>Belum ada posisi kolateral atau hutang Aave V3 terdeteksi.</span>
              </div>
              <p className="mt-1 text-zinc-500">
                Pastikan wallet sudah ditambahkan dan disinkronkan di menu Wallet.
              </p>
            </div>
          ) : (
            activeAavePositions.map(({ wallet, chain }) => {
              const status = getHealthStatus(chain.healthFactor);
              return (
                <div
                  key={`${wallet.walletId}-${chain.chainId}`}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-zinc-100">
                        {chain.chainName}
                      </span>
                      <span className="ml-2 text-zinc-500">
                        {wallet.label} ({shortenAddress(wallet.address)})
                      </span>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.bgClass} ${status.colorClass}`}
                    >
                      HF {formatHealthFactor(chain.healthFactor)}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-zinc-950/60 p-2.5">
                    <div>
                      <span className="text-[10px] text-zinc-500">
                        Kolateral ({chain.symbol})
                      </span>
                      <p className="font-mono font-medium text-zinc-100">
                        {formatBtcOrSats(
                          chain.aaveCollateralBtc,
                          goal.displayUnit,
                          goal.hideBalances
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500">
                        Total Collat USD
                      </span>
                      <p className="font-mono font-medium text-zinc-100">
                        {goal.hideBalances
                          ? "$••••"
                          : `$${chain.aaveTotalCollateralUsd.toFixed(2)}`}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500">Hutang USD</span>
                      <p className="font-mono font-medium text-rose-300">
                        {goal.hideBalances
                          ? "$••••"
                          : `$${chain.aaveTotalDebtUsd.toFixed(2)}`}
                      </p>
                    </div>
                  </div>
                  {(chain.supplyApyPct !== undefined ||
                    chain.borrowApyPct !== undefined) && (
                    <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-zinc-400">
                      <span>
                        Supply APY:{" "}
                        <span className="font-mono text-emerald-400">
                          {(chain.supplyApyPct ?? 0).toFixed(2)}%
                        </span>
                      </span>
                      <span>
                        Borrow APY:{" "}
                        <span className="font-mono text-amber-300">
                          {(chain.borrowApyPct ?? 0).toFixed(2)}%
                        </span>
                      </span>
                    </div>
                  )}

                  {/* Per-Position Accrued Interest */}
                  {chain.aaveTotalDebtUsd > 0.01 &&
                    (() => {
                      const posKey = `${wallet.walletId}:${chain.chainId}`;
                      const savedPrincipal = goal.aavePrincipals?.[posKey];
                      const hasPosPrincipal = savedPrincipal !== undefined;
                      const posAccruedUsd = hasPosPrincipal
                        ? Math.max(0, chain.aaveTotalDebtUsd - savedPrincipal)
                        : 0;
                      const draftVal =
                        positionPrincipalDrafts[posKey] ??
                        (hasPosPrincipal ? savedPrincipal.toFixed(2) : "");

                      return (
                        <div className="mt-2.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-2.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-zinc-400">
                              Bunga Berjalan Posisi Ini
                            </span>
                            <span className="font-mono font-semibold text-amber-400">
                              {hasPosPrincipal
                                ? `${formatFiat(
                                    posAccruedUsd,
                                    goal.preferredFiat,
                                    usdToIdr,
                                    goal.hideBalances
                                  )} ($${posAccruedUsd.toFixed(2)})`
                                : "Belum di-scan / diisi"}
                            </span>
                          </div>
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              const val = Math.max(0, Number(draftVal) || 0);
                              const nextMap = {
                                ...(goal.aavePrincipals ?? {}),
                                [posKey]: val,
                              };
                              await repo.updateGoal({ aavePrincipals: nextMap });
                            }}
                            className="mt-2 flex gap-1.5"
                          >
                            <input
                              type="number"
                              step="any"
                              placeholder="Pokok posisi (USD)"
                              value={draftVal}
                              onChange={(e) =>
                                setPositionPrincipalDrafts((prev) => ({
                                  ...prev,
                                  [posKey]: e.target.value,
                                }))
                              }
                              className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-zinc-100 focus:border-amber-500 focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
                            >
                              Simpan
                            </button>
                          </form>
                        </div>
                      );
                    })()}
                </div>
              );
            })
          )}
        </section>
          </>
        )}

        {aaveTab === "SIMULATOR" && (
          <>
            {/* What-If Simulator */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Simulator &ldquo;What-If&rdquo; (Offline)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setPriceChangePct(0);
                setAddCollateralBtc(0);
                setRepayDebtUsd(0);
              }}
              className="text-xs text-amber-400 hover:underline"
            >
              Reset
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Perubahan Harga BTC</span>
                <span className="font-mono font-semibold text-zinc-100">
                  {priceChangePct > 0 ? `+${priceChangePct}%` : `${priceChangePct}%`}{" "}
                  (
                  {formatFiat(
                    simulation.simBtcPrice,
                    goal.preferredFiat,
                    usdToIdr,
                    false
                  )}
                  )
                </span>
              </div>
              <input
                type="range"
                min={-70}
                max={50}
                step={5}
                value={priceChangePct}
                onChange={(e) => setPriceChangePct(Number(e.target.value))}
                className="mt-2 w-full accent-amber-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Tambah Kolateral BTC</span>
                <span className="font-mono font-semibold text-emerald-400">
                  +{addCollateralBtc.toFixed(3)} BTC
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.005}
                value={addCollateralBtc}
                onChange={(e) => setAddCollateralBtc(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Cicil Hutang Stablecoin</span>
                <span className="font-mono font-semibold text-amber-300">
                  -${repayDebtUsd.toLocaleString("en-US")} USD
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(5000, Math.ceil(totalDebtUsd))}
                step={100}
                value={repayDebtUsd}
                onChange={(e) => setRepayDebtUsd(Number(e.target.value))}
                className="mt-2 w-full accent-amber-500"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5">
            <div>
              <span className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Calculator className="h-3.5 w-3.5" /> Hasil Simulasi HF
              </span>
              <p className={`mt-0.5 font-mono text-xl font-bold ${simStatus.colorClass}`}>
                {formatHealthFactor(simulation.simHf)}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-zinc-400">
                Harga Likuidasi Baru
              </span>
              <p className="mt-0.5 font-mono text-sm font-semibold text-zinc-200">
                {simulation.simLiqPrice
                  ? formatFiat(
                      simulation.simLiqPrice,
                      goal.preferredFiat,
                      usdToIdr,
                      false
                    )
                  : "Aman (0 Hutang)"}
              </p>
            </div>
          </div>
        </section>
          </>
        )}

        {aaveTab === "KALKULATOR" && (
          <DeleveragingPlanner
            currentDebtUsd={totalDebtUsd}
            currentCollateralUsd={baseCollateralUsd}
            liquidationThreshold={liqThreshold}
            avgBorrowApyPct={snapshot?.avgBorrowApyPct ?? 5}
            preferredFiat={goal.preferredFiat}
            usdToIdr={usdToIdr}
          />
        )}
      </div>
    </AppShell>
  );
}
