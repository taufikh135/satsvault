import {
  createPublicClient,
  fallback,
  formatUnits,
  http,
  isAddress,
  type PublicClient,
} from "viem";
import { normalize } from "viem/ens";
import {
  AAVE_DATA_PROVIDER_ABI,
  AAVE_POOL_ABI,
  ERC20_BALANCE_ABI,
  SUPPORTED_CHAINS,
} from "@/lib/chains";
import type {
  ChainAssetBalance,
  SupportedChainId,
  TrackedWallet,
  WalletSyncResult,
} from "@/types";

const clientCache = new Map<SupportedChainId, PublicClient>();

export function getChainClient(chainId: SupportedChainId): PublicClient {
  const existing = clientCache.get(chainId);
  if (existing) return existing;

  const config = SUPPORTED_CHAINS[chainId];
  const client = createPublicClient({
    chain: config.viemChain,
    transport: fallback(
      config.rpcUrls.map((url) => http(url, { timeout: 7000 })),
      { rank: false }
    ),
  });
  clientCache.set(chainId, client);
  return client;
}

export async function resolveEnsOrAddress(
  input: string
): Promise<`0x${string}` | null> {
  const trimmed = input.trim();
  if (isAddress(trimmed)) {
    return trimmed as `0x${string}`;
  }
  if (trimmed.endsWith(".eth")) {
    try {
      const ethClient = getChainClient(1);
      const resolved = await ethClient.getEnsAddress({
        name: normalize(trimmed),
      });
      return resolved;
    } catch {
      return null;
    }
  }
  return null;
}

export async function fetchWalletChainPosition(
  address: `0x${string}`,
  chainId: SupportedChainId
): Promise<ChainAssetBalance> {
  const config = SUPPORTED_CHAINS[chainId];
  const primarySymbol = config.tokens[0].symbol;

  try {
    const client = getChainClient(chainId);

    // Build multicall contracts:
    // 1. ERC20 balanceOf for each BTC token on this chain
    // 2. Aave DataProvider getUserReserveData for each BTC token on this chain
    // 3. Aave Pool getUserAccountData for overall collateral, debt, HF
    const tokenSpotCalls = config.tokens.map((t) => ({
      address: t.address,
      abi: ERC20_BALANCE_ABI,
      functionName: "balanceOf" as const,
      args: [address] as const,
    }));

    const tokenAaveCalls = config.tokens.map((t) => ({
      address: config.aaveDataProvider,
      abi: AAVE_DATA_PROVIDER_ABI,
      functionName: "getUserReserveData" as const,
      args: [t.address, address] as const,
    }));

    const accountDataCall = {
      address: config.aavePool,
      abi: AAVE_POOL_ABI,
      functionName: "getUserAccountData" as const,
      args: [address] as const,
    };

    const btcReserveCall = {
      address: config.aaveDataProvider,
      abi: AAVE_DATA_PROVIDER_ABI,
      functionName: "getReserveData" as const,
      args: [config.tokens[0].address] as const,
    };

    const stableReserveCall = {
      address: config.aaveDataProvider,
      abi: AAVE_DATA_PROVIDER_ABI,
      functionName: "getReserveData" as const,
      args: [config.primaryStablecoin] as const,
    };

    const results = await client.multicall({
      contracts: [
        ...tokenSpotCalls,
        ...tokenAaveCalls,
        accountDataCall,
        btcReserveCall,
        stableReserveCall,
      ],
      allowFailure: true,
    });

    const tokenCount = config.tokens.length;
    let spotBalanceBtc = 0;
    let aaveCollateralBtc = 0;

    for (let i = 0; i < tokenCount; i++) {
      const token = config.tokens[i];
      const spotRes = results[i];
      if (spotRes?.status === "success" && typeof spotRes.result === "bigint") {
        spotBalanceBtc += Number(formatUnits(spotRes.result, token.decimals));
      }

      const aaveRes = results[tokenCount + i];
      if (aaveRes?.status === "success" && Array.isArray(aaveRes.result)) {
        const currentATokenBalance = aaveRes.result[0] as bigint;
        aaveCollateralBtc += Number(
          formatUnits(currentATokenBalance, token.decimals)
        );
      }
    }

    const accountRes = results[tokenCount * 2];
    let aaveTotalCollateralUsd = 0;
    let aaveTotalDebtUsd = 0;
    let aaveAvailableBorrowsUsd = 0;
    let aaveLiquidationThreshold = 0.78;
    let aaveLtv = 0.73;
    let healthFactor: number | null = null;

    if (accountRes?.status === "success" && Array.isArray(accountRes.result)) {
      const [
        totalCollateralBase,
        totalDebtBase,
        availableBorrowsBase,
        currentLiquidationThreshold,
        ltv,
        rawHealthFactor,
      ] = accountRes.result as [bigint, bigint, bigint, bigint, bigint, bigint];

      // Aave V3 Base currency is USD with 8 decimals
      aaveTotalCollateralUsd = Number(formatUnits(totalCollateralBase, 8));
      aaveTotalDebtUsd = Number(formatUnits(totalDebtBase, 8));
      aaveAvailableBorrowsUsd = Number(formatUnits(availableBorrowsBase, 8));
      aaveLiquidationThreshold = Number(currentLiquidationThreshold) / 10_000;
      aaveLtv = Number(ltv) / 10_000;

      if (aaveTotalDebtUsd > 0.01) {
        const hfNum = Number(formatUnits(rawHealthFactor, 18));
        healthFactor = Number.isFinite(hfNum) && hfNum < 1000 ? hfNum : null;
      }
    }

    const btcReserveRes = results[tokenCount * 2 + 1];
    let supplyApyPct = 0;
    if (
      btcReserveRes?.status === "success" &&
      Array.isArray(btcReserveRes.result)
    ) {
      const liquidityRate = btcReserveRes.result[5] as bigint;
      supplyApyPct = Number(formatUnits(liquidityRate, 27)) * 100;
    }

    const stableReserveRes = results[tokenCount * 2 + 2];
    let borrowApyPct = 0;
    if (
      stableReserveRes?.status === "success" &&
      Array.isArray(stableReserveRes.result)
    ) {
      const variableBorrowRate = stableReserveRes.result[6] as bigint;
      borrowApyPct = Number(formatUnits(variableBorrowRate, 27)) * 100;
    }

    return {
      chainId,
      chainName: config.name,
      symbol: primarySymbol,
      spotBalanceBtc,
      aaveCollateralBtc,
      aaveTotalCollateralUsd,
      aaveTotalDebtUsd,
      aaveAvailableBorrowsUsd,
      aaveLiquidationThreshold:
        aaveLiquidationThreshold > 0 ? aaveLiquidationThreshold : 0.78,
      aaveLtv: aaveLtv > 0 ? aaveLtv : 0.73,
      healthFactor,
      supplyApyPct,
      borrowApyPct,
    };
  } catch (err) {
    return {
      chainId,
      chainName: config.name,
      symbol: primarySymbol,
      spotBalanceBtc: 0,
      aaveCollateralBtc: 0,
      aaveTotalCollateralUsd: 0,
      aaveTotalDebtUsd: 0,
      aaveAvailableBorrowsUsd: 0,
      aaveLiquidationThreshold: 0.78,
      aaveLtv: 0.73,
      healthFactor: null,
      error: err instanceof Error ? err.message : "RPC timeout",
    };
  }
}

export async function syncWalletsOnChain(
  wallets: TrackedWallet[]
): Promise<WalletSyncResult[]> {
  return Promise.all(
    wallets.map(async (wallet) => {
      const chains = await Promise.all(
        wallet.chains.map((chainId) =>
          fetchWalletChainPosition(wallet.address, chainId)
        )
      );
      return {
        walletId: wallet.id,
        address: wallet.address,
        label: wallet.label,
        chains,
      };
    })
  );
}
