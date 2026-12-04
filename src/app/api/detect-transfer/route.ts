import { NextResponse } from "next/server";
import { isAddress, parseAbiItem } from "viem";
import { matchKnownBridge } from "@/lib/bridges";
import { SUPPORTED_CHAINS } from "@/lib/chains";
import { getChainClient } from "@/lib/evm-reader";
import type { SupportedChainId } from "@/types";

const TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)"
);
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const chainId = Number(body?.chainId) as SupportedChainId;
    const address = String(body?.address ?? "");
    const ownedAddresses: string[] = Array.isArray(body?.ownedAddresses)
      ? body.ownedAddresses.map((a: string) => a.toLowerCase())
      : [];

    const config = SUPPORTED_CHAINS[chainId];
    if (!config || !isAddress(address)) {
      return NextResponse.json(
        { sourceType: "TOPUP", sourceLabel: "Transfer Masuk" },
        { status: 200 }
      );
    }

    const client = getChainClient(chainId);
    const latestBlock = await client.getBlockNumber();
    const windowSize = BigInt(2000);
    const fromBlock =
      latestBlock > windowSize ? latestBlock - windowSize : BigInt(0);

    // Query Transfer logs to this wallet for each BTC token on this chain
    const logsArrays = await Promise.all(
      config.tokens.map((t) =>
        client
          .getLogs({
            address: t.address,
            event: TRANSFER_EVENT,
            args: { to: address as `0x${string}` },
            fromBlock,
            toBlock: latestBlock,
          })
          .catch(() => [])
      )
    );

    const allLogs = logsArrays
      .flat()
      .sort((a, b) =>
        Number((b.blockNumber ?? BigInt(0)) - (a.blockNumber ?? BigInt(0)))
      );

    const latestLog = allLogs[0];
    if (!latestLog) {
      return NextResponse.json({
        sourceType: "TOPUP",
        sourceLabel: "Transfer Masuk",
      });
    }

    const fromAddr = String(latestLog.args?.from ?? "").toLowerCase();
    const txHash = latestLog.transactionHash;

    if (fromAddr && ownedAddresses.includes(fromAddr)) {
      return NextResponse.json({
        sourceType: "SELF_TRANSFER",
        sourceLabel: "Transfer Internal HD Wallet",
        txHash,
      });
    }

    let txFrom: string | undefined;
    let txTo: string | undefined;
    if (txHash) {
      try {
        const tx = await client.getTransaction({ hash: txHash });
        txFrom = tx.from?.toLowerCase();
        txTo = tx.to?.toLowerCase() ?? undefined;
      } catch {
        // Ignore if tx lookup fails
      }
    }

    const bridgeName = matchKnownBridge(fromAddr, txTo, txFrom);
    if (bridgeName) {
      return NextResponse.json({
        sourceType: "BRIDGE",
        sourceLabel: bridgeName,
        txHash,
      });
    }

    if (fromAddr === ZERO_ADDRESS) {
      return NextResponse.json({
        sourceType: "BRIDGE",
        sourceLabel: `Bridge Mint (${config.shortName})`,
        txHash,
      });
    }

    return NextResponse.json({
      sourceType: "TOPUP",
      sourceLabel: "Transfer Masuk",
      txHash,
    });
  } catch {
    return NextResponse.json({
      sourceType: "TOPUP",
      sourceLabel: "Transfer Masuk",
    });
  }
}
