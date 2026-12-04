import { NextResponse } from "next/server";
import { isAddress } from "viem";
import { syncWalletsOnChain } from "@/lib/evm-reader";
import { getBtcPrices } from "@/lib/prices";
import type { PortfolioSnapshot, TrackedWallet } from "@/types";

export async function GET() {
  const prices = await getBtcPrices();
  return NextResponse.json({
    ...prices,
    timestamp: Date.now(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const wallets: TrackedWallet[] = Array.isArray(body?.wallets)
      ? body.wallets.filter(
          (w: TrackedWallet) =>
            w &&
            typeof w.address === "string" &&
            isAddress(w.address) &&
            Array.isArray(w.chains)
        )
      : [];

    const [prices, walletResults] = await Promise.all([
      getBtcPrices(),
      syncWalletsOnChain(wallets),
    ]);

    let totalSpotBtc = 0;
    let totalCollateralBtc = 0;
    let totalAaveCollateralUsd = 0;
    let totalDebtUsd = 0;
    let minHealthFactor: number | null = null;
    let weightedThresholdNumerator = 0;
    let estimatedAnnualBorrowCostUsd = 0;

    for (const wallet of walletResults) {
      for (const chain of wallet.chains) {
        totalSpotBtc += chain.spotBalanceBtc;
        totalCollateralBtc += chain.aaveCollateralBtc;
        totalAaveCollateralUsd += chain.aaveTotalCollateralUsd;
        totalDebtUsd += chain.aaveTotalDebtUsd;
        weightedThresholdNumerator +=
          chain.aaveTotalCollateralUsd * chain.aaveLiquidationThreshold;
        estimatedAnnualBorrowCostUsd +=
          chain.aaveTotalDebtUsd * ((chain.borrowApyPct ?? 0) / 100);

        if (chain.healthFactor !== null) {
          minHealthFactor =
            minHealthFactor === null
              ? chain.healthFactor
              : Math.min(minHealthFactor, chain.healthFactor);
        }
      }
    }

    const weightedLiquidationThreshold =
      totalAaveCollateralUsd > 0
        ? weightedThresholdNumerator / totalAaveCollateralUsd
        : 0.78;
    const avgBorrowApyPct =
      totalDebtUsd > 0 ? (estimatedAnnualBorrowCostUsd / totalDebtUsd) * 100 : 0;
    const estimatedMonthlyBorrowCostUsd = estimatedAnnualBorrowCostUsd / 12;

    const snapshot: PortfolioSnapshot = {
      id: "latest",
      timestamp: Date.now(),
      btcPriceUsd: prices.btcPriceUsd,
      usdToIdr: prices.usdToIdr,
      totalSpotBtc,
      totalCollateralBtc,
      totalAaveCollateralUsd,
      totalDebtUsd,
      minHealthFactor,
      weightedLiquidationThreshold,
      estimatedMonthlyBorrowCostUsd,
      avgBorrowApyPct,
      wallets: walletResults,
    };

    return NextResponse.json(snapshot);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal melakukan sinkronisasi portfolio",
      },
      { status: 500 }
    );
  }
}
