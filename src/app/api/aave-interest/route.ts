import { NextResponse } from "next/server";
import {
  decodeEventLog,
  formatUnits,
  isAddress,
  pad,
  parseAbiItem,
  toEventSelector,
} from "viem";
import { SUPPORTED_CHAINS } from "@/lib/chains";
import { getChainClient } from "@/lib/evm-reader";
import type { SupportedChainId } from "@/types";

const BORROW_EVENT = parseAbiItem(
  "event Borrow(address indexed reserve, address user, address indexed onBehalfOf, uint256 amount, uint8 interestRateMode, uint256 borrowRate, uint16 indexed referralCode)"
);
const REPAY_EVENT = parseAbiItem(
  "event Repay(address indexed reserve, address indexed user, address indexed repayer, uint256 amount, bool useATokens)"
);

const BORROW_TOPIC = toEventSelector(BORROW_EVENT);
const REPAY_TOPIC = toEventSelector(REPAY_EVENT);

const BLOCKSCOUT_V1_APIS: Partial<Record<SupportedChainId, string>> = {
  8453: "https://base.blockscout.com/api",
  1: "https://eth.blockscout.com/api",
  42161: "https://arbitrum.blockscout.com/api",
};

// Known stablecoin decimals (defaults to 6 on Eth/Base/Arb, 18 on BSC)
const DECIMALS_BY_RESERVE: Record<string, number> = {
  // Base
  "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": 6, // USDC
  "0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca": 6, // USDbC
  // Ethereum
  "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": 6, // USDC
  "0xdac17f958d2ee523a2206206994597c13d831ec7": 6, // USDT
  "0x6b175474e89094c44da98b954eedeac495271d0f": 18, // DAI
  "0x40d16fc0246ad3160ccc09b8d0d3a2cd28ae6c2f": 18, // GHO
  // Arbitrum
  "0xaf88d065e77c8cc2239327c5edb3a432268e5831": 6, // USDC
  "0xff970a61a04b1ca14834a43f5de4533ebddb5cc8": 6, // USDC.e
  "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9": 6, // USDT
  "0xda10009cbd5d07dd0cecc66161fc93d7c9000da1": 18, // DAI
  // BSC
  "0x55d398326f99059ff775485246999027b3197955": 18, // USDT
  "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": 18, // USDC
};

function getReserveDecimals(reserve: string, chainId: SupportedChainId): number {
  const known = DECIMALS_BY_RESERVE[reserve.toLowerCase()];
  if (known !== undefined) return known;
  return chainId === 56 ? 18 : 6;
}

async function fetchBlockscoutAaveLogs(
  chainId: SupportedChainId,
  poolAddress: string,
  topic0: string,
  userTopic2: string
): Promise<Array<{ topics: string[]; data: string }> | null> {
  const apiUrl = BLOCKSCOUT_V1_APIS[chainId];
  if (!apiUrl) return null;

  try {
    const url = `${apiUrl}?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=${poolAddress}&topic0=${topic0}&topic2=${userTopic2}&topic0_2_opr=and`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;
    const json = await res.json();
    if (!Array.isArray(json?.result)) return null;
    return json.result;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const wallets: Array<{
      id?: string;
      address: string;
      chains: SupportedChainId[];
    }> = Array.isArray(body?.wallets) ? body.wallets : [];

    let totalBorrowedUsd = 0;
    let totalRepaidUsd = 0;
    let borrowCount = 0;
    let repayCount = 0;
    const positions: Record<
      string,
      {
        totalBorrowedUsd: number;
        totalRepaidUsd: number;
        netPrincipalUsd: number;
        borrowCount: number;
        repayCount: number;
      }
    > = {};

    for (const wallet of wallets) {
      if (!isAddress(wallet.address)) continue;
      const paddedUser = pad(wallet.address as `0x${string}`, {
        size: 32,
      }).toLowerCase();

      for (const chainId of wallet.chains ?? []) {
        const config = SUPPORTED_CHAINS[chainId];
        if (!config) continue;

        let posBorrowed = 0;
        let posRepaid = 0;
        let posBorrowCount = 0;
        let posRepayCount = 0;

        let borrowLogs = await fetchBlockscoutAaveLogs(
          chainId,
          config.aavePool,
          BORROW_TOPIC,
          paddedUser
        );
        let repayLogs = await fetchBlockscoutAaveLogs(
          chainId,
          config.aavePool,
          REPAY_TOPIC,
          paddedUser
        );

        // Fallback to RPC recent 5000 blocks for BSC or if Blockscout unavailable
        if (borrowLogs === null || repayLogs === null) {
          try {
            const client = getChainClient(chainId);
            const latest = await client.getBlockNumber();
            const windowSize = BigInt(5000);
            const fromBlock =
              latest > windowSize ? latest - windowSize : BigInt(0);

            if (borrowLogs === null) {
              const raw = await client
                .getLogs({
                  address: config.aavePool,
                  event: BORROW_EVENT,
                  args: { onBehalfOf: wallet.address as `0x${string}` },
                  fromBlock,
                  toBlock: latest,
                })
                .catch(() => []);
              borrowLogs = raw.map((l) => ({
                topics: l.topics as string[],
                data: l.data,
              }));
            }
            if (repayLogs === null) {
              const raw = await client
                .getLogs({
                  address: config.aavePool,
                  event: REPAY_EVENT,
                  args: { user: wallet.address as `0x${string}` },
                  fromBlock,
                  toBlock: latest,
                })
                .catch(() => []);
              repayLogs = raw.map((l) => ({
                topics: l.topics as string[],
                data: l.data,
              }));
            }
          } catch {
            borrowLogs = borrowLogs ?? [];
            repayLogs = repayLogs ?? [];
          }
        }

        for (const log of borrowLogs) {
          try {
            const decoded = decodeEventLog({
              abi: [BORROW_EVENT],
              data: log.data as `0x${string}`,
              topics: log.topics as [`0x${string}`, ...`0x${string}`[]],
            });
            const reserve = String(decoded.args.reserve ?? "");
            const amount = decoded.args.amount as bigint;
            const decimals = getReserveDecimals(reserve, chainId);
            const usd = Number(formatUnits(amount, decimals));
            posBorrowed += usd;
            posBorrowCount++;
            totalBorrowedUsd += usd;
            borrowCount++;
          } catch {
            // Skip undecodable log
          }
        }

        for (const log of repayLogs) {
          try {
            const decoded = decodeEventLog({
              abi: [REPAY_EVENT],
              data: log.data as `0x${string}`,
              topics: log.topics as [`0x${string}`, ...`0x${string}`[]],
            });
            const reserve = String(decoded.args.reserve ?? "");
            const amount = decoded.args.amount as bigint;
            const decimals = getReserveDecimals(reserve, chainId);
            const usd = Number(formatUnits(amount, decimals));
            posRepaid += usd;
            posRepayCount++;
            totalRepaidUsd += usd;
            repayCount++;
          } catch {
            // Skip undecodable log
          }
        }

        const posKey = `${wallet.id ?? wallet.address}:${chainId}`;
        positions[posKey] = {
          totalBorrowedUsd: posBorrowed,
          totalRepaidUsd: posRepaid,
          netPrincipalUsd: Math.max(0, posBorrowed - posRepaid),
          borrowCount: posBorrowCount,
          repayCount: posRepayCount,
        };
      }
    }

    const netPrincipalUsd = Math.max(0, totalBorrowedUsd - totalRepaidUsd);

    return NextResponse.json({
      totalBorrowedUsd,
      totalRepaidUsd,
      netPrincipalUsd,
      borrowCount,
      repayCount,
      positions,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menghitung riwayat bunga Aave",
      },
      { status: 500 }
    );
  }
}
