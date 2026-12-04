import type { PortfolioSnapshot, SavingsBucket } from "@/types";

export function getBucketTargetUsd(
  bucket: SavingsBucket,
  btcPriceUsd: number,
  usdToIdr: number
): number {
  if (bucket.targetCurrency === "BTC") {
    return bucket.targetAmount * btcPriceUsd;
  }
  if (bucket.targetCurrency === "SATS") {
    return (bucket.targetAmount / 100_000_000) * btcPriceUsd;
  }
  if (bucket.targetCurrency === "IDR") {
    return usdToIdr > 0 ? bucket.targetAmount / usdToIdr : 0;
  }
  return bucket.targetAmount;
}

export function getBucketAllocatedBtc(
  bucket: SavingsBucket,
  snapshot: PortfolioSnapshot | undefined
): {
  btc: number;
  spotBtc: number;
  collateralBtc: number;
  debtUsd: number;
  isOnChain: boolean;
} {
  if (bucket.walletId && snapshot) {
    const walletData = snapshot.wallets.find(
      (w) => w.walletId === bucket.walletId
    );
    if (walletData) {
      let spotBtc = 0;
      let collateralBtc = 0;
      let debtUsd = 0;
      for (const c of walletData.chains) {
        spotBtc += c.spotBalanceBtc;
        collateralBtc += c.aaveCollateralBtc;
        debtUsd += c.aaveTotalDebtUsd;
      }
      return {
        btc: spotBtc + collateralBtc,
        spotBtc,
        collateralBtc,
        debtUsd,
        isOnChain: true,
      };
    }
  }

  return {
    btc: bucket.allocatedBtc,
    spotBtc: bucket.allocatedBtc,
    collateralBtc: 0,
    debtUsd: 0,
    isOnChain: false,
  };
}
