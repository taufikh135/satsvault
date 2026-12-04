import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { mysqlDb } from "@/db";
import { bucketsTable, goalsTable, walletsTable } from "@/db/schema";
import { syncWalletsOnChain } from "@/lib/evm-reader";
import { getBtcPrices } from "@/lib/prices";
import { sendPushToAll } from "@/lib/web-push";

const BUY_ALERT_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const headerSecret = request.headers.get("x-cron-secret");
  if (secret && headerSecret !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [wallets, goals, buckets, prices] = await Promise.all([
      mysqlDb.select().from(walletsTable),
      mysqlDb.select().from(goalsTable),
      mysqlDb.select().from(bucketsTable),
      getBtcPrices(),
    ]);

    const goal = goals.find((g) => g.id === "default");
    const threshold = goal?.hfAlertThreshold ?? 1.8;

    const results = await syncWalletsOnChain(
      wallets.map((w) => ({
        ...w,
        address: w.address as `0x${string}`,
      }))
    );

    const alertsTriggered: string[] = [];
    const walletBtcMap = new Map<string, number>();
    let minHf: number | null = null;

    // 1. Check Health Factor & Top-Ups per wallet
    for (const wRes of results) {
      let walletBtc = 0;
      for (const c of wRes.chains) {
        walletBtc += c.spotBalanceBtc + c.aaveCollateralBtc;
        if (c.healthFactor !== null) {
          minHf =
            minHf === null ? c.healthFactor : Math.min(minHf, c.healthFactor);
        }
      }
      walletBtcMap.set(wRes.walletId, walletBtc);

      const dbWallet = wallets.find((w) => w.id === wRes.walletId);
      if (dbWallet) {
        if (
          dbWallet.lastSyncedBtc !== null &&
          dbWallet.lastSyncedBtc !== undefined
        ) {
          const delta = walletBtc - dbWallet.lastSyncedBtc;
          if (delta >= 0.000001) {
            await sendPushToAll({
              title: `Top-Up Masuk: ${dbWallet.label}`,
              body: `+${delta.toFixed(6)} BTC masuk ke wallet Anda.`,
              url: "/goals",
            });
            alertsTriggered.push(`topup:${dbWallet.label}`);
          }
        }
        await mysqlDb
          .update(walletsTable)
          .set({ lastSyncedBtc: walletBtc })
          .where(eq(walletsTable.id, dbWallet.id));
      }
    }

    // 2. Check Aave Health Factor Alert
    if (minHf !== null && minHf < threshold) {
      await sendPushToAll({
        title: `Peringatan Aave: HF ${minHf.toFixed(2)}`,
        body: `Health Factor turun di bawah batas aman (${threshold.toFixed(2)}). Segera cek posisi kolateral Anda.`,
        url: "/aave",
      });
      alertsTriggered.push(`aave_hf:${minHf.toFixed(2)}`);
    }

    // 3. Check Savings Goals Achieved 100%
    for (const bucket of buckets) {
      if (bucket.status !== "ACTIVE") continue;
      const btcForBucket = bucket.walletId
        ? (walletBtcMap.get(bucket.walletId) ?? bucket.allocatedBtc)
        : bucket.allocatedBtc;

      const targetUsd =
        bucket.targetCurrency === "BTC"
          ? bucket.targetAmount * prices.btcPriceUsd
          : bucket.targetCurrency === "SATS"
            ? (bucket.targetAmount / 100_000_000) * prices.btcPriceUsd
            : bucket.targetCurrency === "IDR"
              ? prices.usdToIdr > 0
                ? bucket.targetAmount / prices.usdToIdr
                : 0
              : bucket.targetAmount;

      const allocatedUsd = btcForBucket * prices.btcPriceUsd;
      if (targetUsd > 0 && allocatedUsd >= targetUsd) {
        await sendPushToAll({
          title: `Target Tercapai: ${bucket.name}!`,
          body: `Pos tujuan "${bucket.name}" sudah mencapai 100%.`,
          url: "/goals",
        });
        await mysqlDb
          .update(bucketsTable)
          .set({ status: "ACHIEVED" })
          .where(eq(bucketsTable.id, bucket.id));
        alertsTriggered.push(`goal_achieved:${bucket.name}`);
      }
    }

    // 4. Check Buy-the-Dip BTC Price Target (IDR)
    const btcPriceIdr = prices.btcPriceUsd * prices.usdToIdr;
    if (
      goal?.buyTargetIdr &&
      goal.buyTargetIdr > 0 &&
      btcPriceIdr <= goal.buyTargetIdr
    ) {
      const lastAlert = goal.lastBuyAlertAt ?? 0;
      if (Date.now() - lastAlert >= BUY_ALERT_COOLDOWN_MS) {
        const formattedIdr = new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0,
        }).format(btcPriceIdr);

        await sendPushToAll({
          title: "Zona Beli BTC (Buy the Dip)!",
          body: `Harga 1 BTC saat ini ${formattedIdr} — di bawah target incaran Anda.`,
          url: "/goals",
        });
        await mysqlDb
          .update(goalsTable)
          .set({ lastBuyAlertAt: Date.now() })
          .where(eq(goalsTable.id, "default"));
        alertsTriggered.push("buy_the_dip");
      }
    }

    return NextResponse.json({
      ok: true,
      minHf,
      btcPriceIdr: Math.round(btcPriceIdr),
      alertsTriggered,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menjalankan pemeriksaan alert",
      },
      { status: 500 }
    );
  }
}
