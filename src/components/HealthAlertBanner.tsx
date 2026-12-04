"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { formatFiat, formatHealthFactor } from "@/lib/format";
import type { FiatCurrency } from "@/types";

interface HealthAlertBannerProps {
  minHealthFactor: number | null | undefined;
  threshold: number;
  btcPriceUsd: number;
  usdToIdr: number;
  preferredFiat: FiatCurrency;
  showAaveLink?: boolean;
}

export function HealthAlertBanner({
  minHealthFactor,
  threshold,
  btcPriceUsd,
  usdToIdr,
  preferredFiat,
  showAaveLink = true,
}: HealthAlertBannerProps) {
  if (
    minHealthFactor === null ||
    minHealthFactor === undefined ||
    !Number.isFinite(minHealthFactor) ||
    minHealthFactor >= threshold
  ) {
    return null;
  }

  const isCritical = minHealthFactor < 1.3;
  const estLiqPriceUsd = btcPriceUsd > 0 ? btcPriceUsd / minHealthFactor : 0;

  return (
    <div
      className={`rounded-2xl border p-3.5 text-xs ${
        isCritical
          ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
          : "border-amber-500/50 bg-amber-500/15 text-amber-200"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            isCritical ? "text-rose-400" : "text-amber-400"
          }`}
        />
        <div className="flex-1">
          <p className="font-semibold">
            Peringatan Health Factor Aave:{" "}
            <span className="font-mono">
              {formatHealthFactor(minHealthFactor)}
            </span>{" "}
            (di bawah batas {threshold.toFixed(2)})
          </p>
          {estLiqPriceUsd > 0 && (
            <p className="mt-0.5 text-[11px] opacity-90">
              Estimasi harga likuidasi:{" "}
              <span className="font-mono font-semibold">
                {formatFiat(estLiqPriceUsd, preferredFiat, usdToIdr, false)}
              </span>
            </p>
          )}
          {showAaveLink && (
            <Link
              href="/aave"
              className="mt-2 inline-flex items-center gap-1 font-semibold underline underline-offset-2"
            >
              Simulasikan tambah kolateral / cicil hutang
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
