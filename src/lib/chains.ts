import { arbitrum, base, bsc, mainnet, type Chain } from "viem/chains";
import type { SupportedChainId } from "@/types";

export interface ChainTokenConfig {
  symbol: "cbBTC" | "BTCB" | "WBTC";
  address: `0x${string}`;
  decimals: number;
}

export interface SupportedChainConfig {
  chainId: SupportedChainId;
  name: string;
  shortName: string;
  viemChain: Chain;
  rpcUrls: string[];
  tokens: ChainTokenConfig[];
  primaryStablecoin: `0x${string}`;
  aavePool: `0x${string}`;
  aaveDataProvider: `0x${string}`;
}

export const SUPPORTED_CHAINS: Record<SupportedChainId, SupportedChainConfig> = {
  8453: {
    chainId: 8453,
    name: "Base",
    shortName: "Base",
    viemChain: base,
    rpcUrls: [
      "https://mainnet.base.org",
      "https://base.llamarpc.com",
      "https://base-rpc.publicnode.com",
    ],
    tokens: [
      {
        symbol: "cbBTC",
        address: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
        decimals: 8,
      },
    ],
    primaryStablecoin: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // USDC Base
    aavePool: "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5",
    aaveDataProvider: "0x2d8A3C5677189723C4cB8873CfC9C8976FDF38Ac",
  },
  56: {
    chainId: 56,
    name: "BNB Smart Chain",
    shortName: "BSC",
    viemChain: bsc,
    rpcUrls: [
      "https://bsc-dataseed.binance.org",
      "https://bsc-rpc.publicnode.com",
      "https://bsc.llamarpc.com",
    ],
    tokens: [
      {
        symbol: "BTCB",
        address: "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c",
        decimals: 18,
      },
    ],
    primaryStablecoin: "0x55d398326f99059fF775485246999027B3197955", // USDT BSC
    aavePool: "0x6807dc923806fE8Fd134338EABCA509979a7e0cB",
    aaveDataProvider: "0x41585C50524fb8c3899B43D7D797d9486AAc94DB",
  },
  1: {
    chainId: 1,
    name: "Ethereum",
    shortName: "ETH",
    viemChain: mainnet,
    rpcUrls: [
      "https://eth.llamarpc.com",
      "https://ethereum-rpc.publicnode.com",
      "https://cloudflare-eth.com",
    ],
    tokens: [
      {
        symbol: "cbBTC",
        address: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
        decimals: 8,
      },
    ],
    primaryStablecoin: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", // USDC Eth
    aavePool: "0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2",
    aaveDataProvider: "0x7B4EB56E7CD4b454BA8ff71E4518426369a138a3",
  },
  42161: {
    chainId: 42161,
    name: "Arbitrum",
    shortName: "ARB",
    viemChain: arbitrum,
    rpcUrls: [
      "https://arb1.arbitrum.io/rpc",
      "https://arbitrum-one-rpc.publicnode.com",
      "https://arbitrum.llamarpc.com",
    ],
    tokens: [
      {
        symbol: "cbBTC",
        address: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
        decimals: 8,
      },
      {
        symbol: "WBTC",
        address: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f",
        decimals: 8,
      },
    ],
    primaryStablecoin: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", // USDC Arb
    aavePool: "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
    aaveDataProvider: "0x69FA688f1Dc47d4B5d8029D5a35FB7a548310654",
  },
};

export const CHAIN_LIST: SupportedChainConfig[] = [
  SUPPORTED_CHAINS[8453],
  SUPPORTED_CHAINS[56],
  SUPPORTED_CHAINS[1],
  SUPPORTED_CHAINS[42161],
];

export const ERC20_BALANCE_ABI = [
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const AAVE_POOL_ABI = [
  {
    name: "getUserAccountData",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "totalCollateralBase", type: "uint256" },
      { name: "totalDebtBase", type: "uint256" },
      { name: "availableBorrowsBase", type: "uint256" },
      { name: "currentLiquidationThreshold", type: "uint256" },
      { name: "ltv", type: "uint256" },
      { name: "healthFactor", type: "uint256" },
    ],
  },
] as const;

export const AAVE_DATA_PROVIDER_ABI = [
  {
    name: "getUserReserveData",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "asset", type: "address" },
      { name: "user", type: "address" },
    ],
    outputs: [
      { name: "currentATokenBalance", type: "uint256" },
      { name: "currentStableDebt", type: "uint256" },
      { name: "currentVariableDebt", type: "uint256" },
      { name: "principalStableDebt", type: "uint256" },
      { name: "scaledVariableDebt", type: "uint256" },
      { name: "stableBorrowRate", type: "uint256" },
      { name: "liquidityRate", type: "uint256" },
      { name: "stableRateLastUpdated", type: "uint40" },
      { name: "usageAsCollateralEnabled", type: "bool" },
    ],
  },
  {
    name: "getReserveData",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "asset", type: "address" }],
    outputs: [
      { name: "unbacked", type: "uint256" },
      { name: "accruedToTreasuryScaled", type: "uint256" },
      { name: "totalAToken", type: "uint256" },
      { name: "totalStableDebt", type: "uint256" },
      { name: "totalVariableDebt", type: "uint256" },
      { name: "liquidityRate", type: "uint256" },
      { name: "variableBorrowRate", type: "uint256" },
      { name: "stableBorrowRate", type: "uint256" },
      { name: "averageStableBorrowRate", type: "uint256" },
      { name: "liquidityIndex", type: "uint256" },
      { name: "variableBorrowIndex", type: "uint256" },
      { name: "lastUpdateTimestamp", type: "uint40" },
    ],
  },
] as const;
