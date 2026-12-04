export type SupportedChainId = 8453 | 56 | 1 | 42161;

export type DisplayUnit = "BTC" | "SATS";
export type FiatCurrency = "IDR" | "USD";

export interface TrackedWallet {
  id: string;
  address: `0x${string}`;
  label: string;
  chains: SupportedChainId[];
  createdAt: number;
}

export interface SavingsGoal {
  id: string; // 'default'
  targetBtc: number;
  preferredFiat: FiatCurrency;
  displayUnit: DisplayUnit;
  hideBalances: boolean;
  hfAlertThreshold?: number;
  aavePrincipalUsd?: number;
  aavePrincipals?: Record<string, number>; // keyed by `${walletId}:${chainId}`
  buyTargetIdr?: number;
}

export interface SavingsBucket {
  id: string;
  name: string;
  targetAmount: number;
  targetCurrency: FiatCurrency | DisplayUnit;
  allocatedBtc: number;
  walletId?: string;
  fundingMode: "SPOT_SAVE" | "AAVE_BORROW";
  status: "ACTIVE" | "ACHIEVED" | "COMPLETED";
  notes?: string;
  createdAt: number;
}

export interface DcaEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type?: "BUY" | "SELL";
  btcAmount: number;
  fiatSpent: number;
  fiatCurrency: FiatCurrency;
  pricePerBtc: number;
  walletId?: string;
  bucketId?: string;
  txHash?: string;
  notes?: string;
  createdAt: number;
}

export interface ChainAssetBalance {
  chainId: SupportedChainId;
  chainName: string;
  symbol: "cbBTC" | "BTCB" | "WBTC";
  spotBalanceBtc: number;
  aaveCollateralBtc: number;
  aaveTotalCollateralUsd: number;
  aaveTotalDebtUsd: number;
  aaveAvailableBorrowsUsd: number;
  aaveLiquidationThreshold: number; // e.g., 0.78 (78%)
  aaveLtv: number; // e.g., 0.73 (73%)
  healthFactor: number | null; // null if no debt
  supplyApyPct?: number;
  borrowApyPct?: number;
  error?: string;
}

export interface WalletSyncResult {
  walletId: string;
  address: `0x${string}`;
  label: string;
  chains: ChainAssetBalance[];
}

export interface PortfolioSnapshot {
  id: string; // 'latest' or timestamp key
  timestamp: number;
  btcPriceUsd: number;
  usdToIdr: number;
  totalSpotBtc: number;
  totalCollateralBtc: number;
  totalAaveCollateralUsd: number;
  totalDebtUsd: number;
  minHealthFactor: number | null;
  weightedLiquidationThreshold: number;
  estimatedMonthlyBorrowCostUsd?: number;
  avgBorrowApyPct?: number;
  wallets: WalletSyncResult[];
}

export interface DailySnapshot {
  date: string; // YYYY-MM-DD
  timestamp: number;
  grossBtc: number;
  netEquityBtc: number;
  spotBtc: number;
  collateralBtc: number;
  debtUsd: number;
  btcPriceUsd: number;
  usdToIdr: number;
}

export interface PendingDcaTopUp {
  id: string;
  walletId: string;
  walletLabel: string;
  bucketId?: string;
  deltaBtc: number;
  estimatedFiat: number;
  fiatCurrency: FiatCurrency;
  btcPriceUsd: number;
  sourceType?: "TOPUP" | "BRIDGE" | "SELF_TRANSFER";
  sourceLabel?: string; // e.g., "Across Bridge", "Base Bridge", "Cross-Chain"
  txHash?: string;
  chainId?: SupportedChainId;
  detectedAt: number;
}
