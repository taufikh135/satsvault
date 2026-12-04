"use client";

import { useMemo, useState } from "react";
import { CalendarCheck2, TrendingUp } from "lucide-react";
import { formatFiat, formatHealthFactor } from "@/lib/format";
import type { FiatCurrency } from "@/types";

interface DeleveragingPlannerProps {
  currentDebtUsd: number;
  currentCollateralUsd: number;
  liquidationThreshold: number;
  avgBorrowApyPct: number;
  preferredFiat: FiatCurrency;
  usdToIdr: number;
}

export function DeleveragingPlanner({
  currentDebtUsd,
  currentCollateralUsd,
  liquidationThreshold,
  avgBorrowApyPct,
  preferredFiat,
  usdToIdr,
}: DeleveragingPlannerProps) {
  const [customDebtUsd, setCustomDebtUsd] = useState<string>("");
  const [monthlyPaymentInput, setMonthlyPaymentInput] = useState<string>(() =>
    preferredFiat === "IDR" ? "2000000" : "150"
  );
  const [customApy, setCustomApy] = useState<string>("");

  const effectiveDebtUsd =
    customDebtUsd !== ""
      ? Math.max(0, Number(customDebtUsd) || 0)
      : currentDebtUsd;

  const effectiveApy =
    customApy !== ""
      ? Math.max(0, Number(customApy) || 0)
      : avgBorrowApyPct > 0
        ? avgBorrowApyPct
        : 5.0;

  const monthlyPaymentNum = Math.max(0, Number(monthlyPaymentInput) || 0);
  const monthlyPaymentUsd =
    preferredFiat === "IDR"
      ? usdToIdr > 0
        ? monthlyPaymentNum / usdToIdr
        : 0
      : monthlyPaymentNum;

  const plan = useMemo(() => {
    if (effectiveDebtUsd <= 0.01) {
      return { status: "NO_DEBT" as const };
    }
    if (monthlyPaymentUsd <= 0) {
      return { status: "NO_PAYMENT" as const };
    }

    const monthlyRate = effectiveApy / 100 / 12;
    const firstMonthInterest = effectiveDebtUsd * monthlyRate;
    if (monthlyPaymentUsd <= firstMonthInterest) {
      return {
        status: "TOO_LOW" as const,
        firstMonthInterest,
      };
    }

    let balance = effectiveDebtUsd;
    let totalInterestUsd = 0;
    let months = 0;
    let hfMonth3: number | null = null;
    let hfMonth6: number | null = null;

    while (balance > 0.01 && months < 120) {
      months++;
      const interest = balance * monthlyRate;
      totalInterestUsd += interest;
      balance = Math.max(0, balance + interest - monthlyPaymentUsd);

      const hfNow =
        balance > 0.01 && currentCollateralUsd > 0
          ? (currentCollateralUsd * liquidationThreshold) / balance
          : null;

      if (months === 3) hfMonth3 = hfNow;
      if (months === 6) hfMonth6 = hfNow;
    }

    return {
      status: "OK" as const,
      months,
      totalInterestUsd,
      totalPaidUsd: effectiveDebtUsd + totalInterestUsd,
      hfMonth3,
      hfMonth6,
    };
  }, [
    effectiveDebtUsd,
    monthlyPaymentUsd,
    effectiveApy,
    currentCollateralUsd,
    liquidationThreshold,
  ]);

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5">
      <div className="flex items-center gap-2">
        <CalendarCheck2 className="h-4 w-4 text-emerald-400" />
        <h2 className="text-sm font-semibold text-zinc-100">
          Kalkulator Pelunasan Hutang Aave
        </h2>
      </div>
      <p className="mt-1 text-xs text-zinc-400">
        Rencanakan cicilan bulanan untuk melunasi pinjaman tanpa menjual BTC.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Hutang Simulasi (USD)
          </label>
          <input
            type="number"
            step="any"
            placeholder={
              currentDebtUsd > 0 ? currentDebtUsd.toFixed(0) : "1500"
            }
            value={customDebtUsd}
            onChange={(e) => setCustomDebtUsd(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Borrow APY (%/thn)
          </label>
          <input
            type="number"
            step="0.1"
            placeholder={(avgBorrowApyPct > 0 ? avgBorrowApyPct : 5).toFixed(2)}
            value={customApy}
            onChange={(e) => setCustomApy(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3">
        <label className="mb-1 block text-[11px] font-medium text-zinc-400">
          Cicilan per Bulan ({preferredFiat})
        </label>
        <input
          type="number"
          step="any"
          value={monthlyPaymentInput}
          onChange={(e) => setMonthlyPaymentInput(e.target.value)}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 font-mono text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
        />
      </div>

      {/* Results */}
      <div className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs">
        {plan.status === "NO_DEBT" && (
          <p className="text-zinc-400">
            Tidak ada hutang aktif. Isi kolom <strong>Hutang Simulasi</strong>{" "}
            di atas jika ingin mensimulasikan rencana pinjaman baru.
          </p>
        )}
        {plan.status === "NO_PAYMENT" && (
          <p className="text-zinc-400">
            Masukkan nominal cicilan per bulan untuk melihat estimasi lunas.
          </p>
        )}
        {plan.status === "TOO_LOW" && (
          <p className="text-rose-400">
            Cicilan lebih kecil dari bunga bulanan (
            {formatFiat(plan.firstMonthInterest, preferredFiat, usdToIdr, false)}
            /bln). Naikkan cicilan agar pokok hutang berkurang.
          </p>
        )}
        {plan.status === "OK" && (
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-zinc-400">Estimasi Lunas</span>
              <span className="font-mono text-lg font-bold text-emerald-400">
                {plan.months >= 120 ? "> 10 Tahun" : `${plan.months} Bulan`}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">Total Bunga Selama Cicilan</span>
              <span className="font-mono font-semibold text-amber-300">
                {formatFiat(
                  plan.totalInterestUsd,
                  preferredFiat,
                  usdToIdr,
                  false
                )}
              </span>
            </div>

            {currentCollateralUsd > 0 && (
              <div className="flex items-center justify-between border-t border-zinc-800 pt-2 text-[11px]">
                <span className="flex items-center gap-1 text-zinc-400">
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                  Proyeksi Health Factor
                </span>
                <span className="font-mono text-zinc-200">
                  Bln 3: {formatHealthFactor(plan.hfMonth3)} • Bln 6:{" "}
                  {formatHealthFactor(plan.hfMonth6)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
