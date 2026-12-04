import { NextResponse } from "next/server";
import { formatUnits, isAddress, parseAbiItem } from "viem";
import { matchKnownBridge } from "@/lib/bridges";
import { SUPPORTED_CHAINS } from "@/lib/chains";
import { getChainClient } from "@/lib/evm-reader";
import type { SupportedChainId } from "@/types";

const TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)"
);
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

const BLOCKSCOUT_BASES: Partial<Record<SupportedChainId, string>> = {
  8453: "https://base.blockscout.com/api/v2",
  1: "https://eth.blockscout.com/api/v2",
  42161: "https://arbitrum.blockscout.com/api/v2",
};

export interface IncomingTxItem {
  txHash: string;
  chainId: SupportedChainId;
  chainName: string;
  symbol: "cbBTC" | "BTCB" | "WBTC";
  date: string;
  timestamp: number;
  btcAmount: number;
  from: string;
  sourceType: "TOPUP" | "BRIDGE" | "SELF_TRANSFER";
  sourceLabel: string;
}

function classifySource(
  from: string,
  toContract: string | undefined,
  ownedAddresses: string[],
  chainShortName: string
): { sourceType: "TOPUP" | "BRIDGE" | "SELF_TRANSFER"; sourceLabel: string } {
  const fromLower = from.toLowerCase();
  if (ownedAddresses.includes(fromLower)) {
    return {
      sourceType: "SELF_TRANSFER",
      sourceLabel: "Transfer Internal HD Wallet",
    };
  }
  const bridge = matchKnownBridge(fromLower, toContract?.toLowerCase());
  if (bridge) {
    return { sourceType: "BRIDGE", sourceLabel: bridge };
  }
  if (fromLower === ZERO_ADDRESS) {
    return {
      sourceType: "BRIDGE",
      sourceLabel: `Bridge Mint (${chainShortName})`,
    };
  }
  return { sourceType: "TOPUP", sourceLabel: "Top-Up Masuk" };
}

async function fetchBlockscoutHistory(
  chainId: SupportedChainId,
  address: string,
  ownedAddresses: string[]
): Promise<IncomingTxItem[] | null> {
  const baseUrl = BLOCKSCOUT_BASES[chainId];
  const config = SUPPORTED_CHAINS[chainId];
  if (!baseUrl || !config) return null;

  try {
    const res = await fetch(
      `${baseUrl}/addresses/${address}/token-transfers?type=ERC-20`,
      { signal: AbortSignal.timeout(6500) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    const targetAddrLower = address.toLowerCase();
    const tokenMap = new Map(
      config.tokens.map((t) => [t.address.toLowerCase(), t])
    );

    const results: IncomingTxItem[] = [];
    for (const item of items) {
      const toHash = String(item?.to?.hash ?? "").toLowerCase();
      const tokenAddr = String(item?.token?.address ?? "").toLowerCase();
      const tokenCfg = tokenMap.get(tokenAddr);
      if (toHash !== targetAddrLower || !tokenCfg) continue;

      const rawValue = String(item?.total?.value ?? "0");
      const decimals = Number(item?.total?.decimals ?? tokenCfg.decimals);
      const btcAmount = Number(formatUnits(BigInt(rawValue), decimals));
      if (!(btcAmount > 0)) continue;

      const iso = String(item?.timestamp ?? new Date().toISOString());
      const ts = new Date(iso).getTime();
      const date = iso.split("T")[0];
      const fromHash = String(item?.from?.hash ?? "");
      const txHash = String(item?.tx_hash ?? "");
      if (!txHash) continue;

      const classified = classifySource(
        fromHash,
        undefined,
        ownedAddresses,
        config.shortName
      );

      results.push({
        txHash,
        chainId,
        chainName: config.name,
        symbol: tokenCfg.symbol,
        date,
        timestamp: Number.isFinite(ts) ? ts : Date.now(),
        btcAmount,
        from: fromHash,
        ...classified,
      });
    }

    return results;
  } catch {
    return null;
  }
}

async function fetchRpcLogsHistory(
  chainId: SupportedChainId,
  address: string,
  ownedAddresses: string[]
): Promise<IncomingTxItem[]> {
  const config = SUPPORTED_CHAINS[chainId];
  if (!config) return [];

  try {
    const client = getChainClient(chainId);
    const latestBlock = await client.getBlockNumber();
    const windowSize = BigInt(5000);
    const fromBlock =
      latestBlock > windowSize ? latestBlock - windowSize : BigInt(0);

    const results: IncomingTxItem[] = [];
    for (const token of config.tokens) {
      const logs = await client
        .getLogs({
          address: token.address,
          event: TRANSFER_EVENT,
          args: { to: address as `0x${string}` },
          fromBlock,
          toBlock: latestBlock,
        })
        .catch(() => []);

      for (const log of logs.slice(-15)) {
        const value = (log.args?.value as bigint | undefined) ?? BigInt(0);
        const btcAmount = Number(formatUnits(value, token.decimals));
        if (!(btcAmount > 0) || !log.transactionHash) continue;

        let ts = Date.now();
        try {
          if (log.blockNumber) {
            const block = await client.getBlock({
              blockNumber: log.blockNumber,
            });
            ts = Number(block.timestamp) * 1000;
          }
        } catch {
          // Keep fallback timestamp
        }

        const fromHash = String(log.args?.from ?? "");
        const classified = classifySource(
          fromHash,
          undefined,
          ownedAddresses,
          config.shortName
        );

        results.push({
          txHash: log.transactionHash,
          chainId,
          chainName: config.name,
          symbol: token.symbol,
          date: new Date(ts).toISOString().split("T")[0],
          timestamp: ts,
          btcAmount,
          from: fromHash,
          ...classified,
        });
      }
    }

    return results;
  } catch {
    return [];
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const address = String(body?.address ?? "");
    const chains: SupportedChainId[] = Array.isArray(body?.chains)
      ? body.chains
      : [8453, 56, 1, 42161];
    const ownedAddresses: string[] = Array.isArray(body?.ownedAddresses)
      ? body.ownedAddresses.map((a: string) => a.toLowerCase())
      : [];

    if (!isAddress(address)) {
      return NextResponse.json(
        { error: "Alamat wallet tidak valid" },
        { status: 400 }
      );
    }

    const perChain = await Promise.all(
      chains.map(async (chainId) => {
        const bs = await fetchBlockscoutHistory(
          chainId,
          address,
          ownedAddresses
        );
        if (bs !== null) return bs;
        return fetchRpcLogsHistory(chainId, address, ownedAddresses);
      })
    );

    const items = perChain
      .flat()
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 40);

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengambil riwayat transaksi",
      },
      { status: 500 }
    );
  }
}
