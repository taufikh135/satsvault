"use client";

import { useCallback, useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useLiveBtcPrice } from "@/hooks/useLiveBtcPrice";
import { db, DEFAULT_GOAL, ensureDefaultGoal } from "@/lib/db";
import { hydrateFromMysql, repo } from "@/lib/repo";
import { generateId } from "@/lib/utils";
import type { PendingDcaTopUp, PortfolioSnapshot } from "@/types";

export function usePortfolioSync() {
  const wallets = useLiveQuery(() => db.wallets.orderBy("createdAt").toArray(), [], []);
  const goal = useLiveQuery(() => db.goals.get("default"), [], DEFAULT_GOAL);
  const buckets = useLiveQuery(() => db.buckets.orderBy("createdAt").toArray(), [], []);
  const dcaEntries = useLiveQuery(
    () => db.dcaEntries.orderBy("date").reverse().toArray(),
    [],
    []
  );
  const snapshot = useLiveQuery(() => db.snapshots.get("latest"), [], undefined);
  const dailySnapshots = useLiveQuery(
    () => db.dailySnapshots.orderBy("date").toArray(),
    [],
    []
  );
  const pendingTopUps = useLiveQuery(
    () => db.pendingTopUps.orderBy("detectedAt").reverse().toArray(),
    [],
    []
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const { liveBtcPriceUsd, liveUsdToIdr, isLiveConnected } =
    useLiveBtcPrice(isOnline);

  useEffect(() => {
    ensureDefaultGoal().then(() => {
      if (typeof navigator === "undefined" || navigator.onLine) {
        hydrateFromMysql();
      }
    });
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const syncNow = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncError("Sedang offline — menampilkan snapshot terakhir.");
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    try {
      const currentWallets = await db.wallets.toArray();
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallets: currentWallets }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || "Gagal sync data on-chain");
      }
      const nextSnapshot: PortfolioSnapshot = await res.json();
      const prevSnapshot = await db.snapshots.get("latest");
      const currentGoal = (await db.goals.get("default")) ?? DEFAULT_GOAL;
      const allBuckets = await db.buckets.toArray();
      const today = new Date().toISOString().split("T")[0];
      const grossBtc =
        nextSnapshot.totalSpotBtc + nextSnapshot.totalCollateralBtc;
      const debtInBtc =
        nextSnapshot.btcPriceUsd > 0
          ? nextSnapshot.totalDebtUsd / nextSnapshot.btcPriceUsd
          : 0;
      const netEquityBtc = Math.max(0, grossBtc - debtInBtc);

      // Detect on-chain BTC top-ups & bridge arrivals per existing wallet
      const detectedTopUps: PendingDcaTopUp[] = [];
      if (prevSnapshot) {
        const ownedAddresses = nextSnapshot.wallets.map((w) => w.address);

        // Compute total decrease across all wallets/chains to spot cross-chain bridge moves
        let totalOutflowBtc = 0;
        for (const nextW of nextSnapshot.wallets) {
          const prevW = prevSnapshot.wallets.find(
            (w) => w.walletId === nextW.walletId
          );
          if (!prevW) continue;
          for (const nc of nextW.chains) {
            const pc = prevW.chains.find((c) => c.chainId === nc.chainId);
            if (!pc) continue;
            const diff =
              nc.spotBalanceBtc +
              nc.aaveCollateralBtc -
              (pc.spotBalanceBtc + pc.aaveCollateralBtc);
            if (diff < -0.000001) totalOutflowBtc += Math.abs(diff);
          }
        }

        for (const nextWallet of nextSnapshot.wallets) {
          const prevWallet = prevSnapshot.wallets.find(
            (w) => w.walletId === nextWallet.walletId
          );
          if (!prevWallet) continue;

          const prevTotal = prevWallet.chains.reduce(
            (sum, c) => sum + c.spotBalanceBtc + c.aaveCollateralBtc,
            0
          );
          const nextTotal = nextWallet.chains.reduce(
            (sum, c) => sum + c.spotBalanceBtc + c.aaveCollateralBtc,
            0
          );
          const deltaBtc = nextTotal - prevTotal;

          if (deltaBtc >= 0.000001) {
            // Find which chain gained the most BTC
            let increasedChainId = nextWallet.chains[0]?.chainId;
            let maxChainGain = 0;
            for (const nc of nextWallet.chains) {
              const pc = prevWallet.chains.find((c) => c.chainId === nc.chainId);
              const gain =
                nc.spotBalanceBtc +
                nc.aaveCollateralBtc -
                ((pc?.spotBalanceBtc ?? 0) + (pc?.aaveCollateralBtc ?? 0));
              if (gain > maxChainGain) {
                maxChainGain = gain;
                increasedChainId = nc.chainId;
              }
            }

            let sourceType: "TOPUP" | "BRIDGE" | "SELF_TRANSFER" = "TOPUP";
            let sourceLabel = "Transfer Masuk";
            let txHash: string | undefined;

            // 1. Check cross-chain outflow match (within 2% bridge fee tolerance)
            if (
              totalOutflowBtc > 0 &&
              Math.abs(totalOutflowBtc - deltaBtc) / deltaBtc <= 0.02
            ) {
              sourceType = "BRIDGE";
              sourceLabel = "Bridge Lintas-Chain";
            } else if (increasedChainId) {
              // 2. Inspect recent Transfer log on-chain for known bridge contracts
              try {
                const detectRes = await fetch("/api/detect-transfer", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    chainId: increasedChainId,
                    address: nextWallet.address,
                    ownedAddresses,
                  }),
                });
                if (detectRes.ok) {
                  const detected = await detectRes.json();
                  sourceType = detected.sourceType ?? "TOPUP";
                  sourceLabel = detected.sourceLabel ?? "Transfer Masuk";
                  txHash = detected.txHash;
                }
              } catch {
                // Keep default TOPUP classification
              }
            }

            if (sourceType !== "TOPUP") {
              continue;
            }

            const linkedBucket = allBuckets.find(
              (b) => b.walletId === nextWallet.walletId
            );
            const fiatCurrency = currentGoal.preferredFiat;
            const estimatedUsd = deltaBtc * nextSnapshot.btcPriceUsd;
            const estimatedFiat =
              fiatCurrency === "IDR"
                ? Math.round(estimatedUsd * nextSnapshot.usdToIdr)
                : Number(estimatedUsd.toFixed(2));

            detectedTopUps.push({
              id: generateId(),
              walletId: nextWallet.walletId,
              walletLabel: nextWallet.label,
              bucketId: linkedBucket?.id,
              deltaBtc,
              estimatedFiat,
              fiatCurrency,
              btcPriceUsd: nextSnapshot.btcPriceUsd,
              sourceType,
              sourceLabel,
              txHash,
              chainId: increasedChainId,
              detectedAt: Date.now(),
            });
          }
        }
      }

      const dailySnap = {
        date: today,
        timestamp: nextSnapshot.timestamp,
        grossBtc,
        netEquityBtc,
        spotBtc: nextSnapshot.totalSpotBtc,
        collateralBtc: nextSnapshot.totalCollateralBtc,
        debtUsd: nextSnapshot.totalDebtUsd,
        btcPriceUsd: nextSnapshot.btcPriceUsd,
        usdToIdr: nextSnapshot.usdToIdr,
      };

      await db.transaction(
        "rw",
        [db.snapshots, db.dailySnapshots, db.pendingTopUps],
        async () => {
          await db.snapshots.put(nextSnapshot);
          await db.dailySnapshots.put(dailySnap);
          if (detectedTopUps.length > 0) {
            await db.pendingTopUps.bulkPut(detectedTopUps);
          }
        }
      );

      await Promise.all([
        repo.saveDailySnapshot(dailySnap),
        repo.savePendingTopUps(detectedTopUps),
      ]);
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : "Gagal terhubung ke server"
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Auto-sync once if we have wallets or no snapshot yet
  useEffect(() => {
    if (snapshot === undefined && isOnline) {
      syncNow();
    }
  }, [snapshot, isOnline, syncNow]);

  const activeGoal = goal ?? DEFAULT_GOAL;
  const btcPriceUsd = liveBtcPriceUsd ?? snapshot?.btcPriceUsd ?? 0;
  const usdToIdr = liveUsdToIdr ?? snapshot?.usdToIdr ?? 16200;
  const totalSpotBtc = snapshot?.totalSpotBtc ?? 0;
  const totalCollateralBtc = snapshot?.totalCollateralBtc ?? 0;
  const totalGrossBtc = totalSpotBtc + totalCollateralBtc;
  const totalDebtUsd = snapshot?.totalDebtUsd ?? 0;
  const debtInBtc = btcPriceUsd > 0 ? totalDebtUsd / btcPriceUsd : 0;
  const netEquityBtc = Math.max(0, totalGrossBtc - debtInBtc);

  return {
    wallets,
    goal: activeGoal,
    buckets,
    dcaEntries,
    snapshot,
    dailySnapshots,
    pendingTopUps,
    isSyncing,
    syncError,
    isOnline,
    isLiveConnected,
    syncNow,
    metrics: {
      btcPriceUsd,
      usdToIdr,
      totalSpotBtc,
      totalCollateralBtc,
      totalGrossBtc,
      totalDebtUsd,
      debtInBtc,
      netEquityBtc,
    },
  };
}
