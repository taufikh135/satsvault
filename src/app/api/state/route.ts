import { asc, desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { mysqlDb } from "@/db";
import {
  bucketsTable,
  dailySnapshotsTable,
  dcaEntriesTable,
  goalsTable,
  pendingTopUpsTable,
  walletsTable,
} from "@/db/schema";

const DEFAULT_GOAL = {
  id: "default",
  targetBtc: 0.1,
  preferredFiat: "IDR" as const,
  displayUnit: "BTC" as const,
  hideBalances: false,
  hfAlertThreshold: 1.8,
  aavePrincipalUsd: null as number | null,
  aavePrincipals: null as Record<string, number> | null,
  buyTargetIdr: null as number | null,
  lastBuyAlertAt: null as number | null,
};

export async function GET() {
  try {
    const [wallets, goals, buckets, dcaEntries, dailySnapshots, pendingTopUps] =
      await Promise.all([
        mysqlDb.select().from(walletsTable).orderBy(asc(walletsTable.createdAt)),
        mysqlDb.select().from(goalsTable),
        mysqlDb.select().from(bucketsTable).orderBy(asc(bucketsTable.createdAt)),
        mysqlDb.select().from(dcaEntriesTable).orderBy(desc(dcaEntriesTable.date)),
        mysqlDb
          .select()
          .from(dailySnapshotsTable)
          .orderBy(asc(dailySnapshotsTable.date)),
        mysqlDb
          .select()
          .from(pendingTopUpsTable)
          .orderBy(desc(pendingTopUpsTable.detectedAt)),
      ]);

    let goal = goals.find((g) => g.id === "default");
    if (!goal) {
      await mysqlDb
        .insert(goalsTable)
        .values(DEFAULT_GOAL)
        .onDuplicateKeyUpdate({ set: { id: "default" } });
      goal = DEFAULT_GOAL;
    }

    return NextResponse.json({
      wallets,
      goal,
      buckets,
      dcaEntries,
      dailySnapshots,
      pendingTopUps,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal membaca data dari MySQL",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const replace = Boolean(body?.replace);

    await mysqlDb.transaction(async (tx) => {
      if (replace) {
        await tx.delete(pendingTopUpsTable);
        await tx.delete(dcaEntriesTable);
        await tx.delete(bucketsTable);
        await tx.delete(walletsTable);
        await tx.delete(dailySnapshotsTable);
        await tx.delete(goalsTable);
      }

      if (Array.isArray(body?.wallets) && body.wallets.length > 0) {
        for (const w of body.wallets) {
          await tx
            .insert(walletsTable)
            .values(w)
            .onDuplicateKeyUpdate({
              set: {
                address: w.address,
                label: w.label,
                chains: w.chains,
              },
            });
        }
      }

      if (Array.isArray(body?.goals) && body.goals.length > 0) {
        for (const g of body.goals) {
          await tx
            .insert(goalsTable)
            .values({
              ...DEFAULT_GOAL,
              ...g,
            })
            .onDuplicateKeyUpdate({
              set: {
                targetBtc: g.targetBtc,
                preferredFiat: g.preferredFiat,
                displayUnit: g.displayUnit,
                hideBalances: g.hideBalances,
                hfAlertThreshold: g.hfAlertThreshold ?? 1.8,
                aavePrincipalUsd: g.aavePrincipalUsd ?? null,
                aavePrincipals: g.aavePrincipals ?? null,
                buyTargetIdr: g.buyTargetIdr ?? null,
              },
            });
        }
      }

      if (Array.isArray(body?.buckets) && body.buckets.length > 0) {
        for (const b of body.buckets) {
          await tx
            .insert(bucketsTable)
            .values(b)
            .onDuplicateKeyUpdate({
              set: {
                name: b.name,
                targetAmount: b.targetAmount,
                targetCurrency: b.targetCurrency,
                allocatedBtc: b.allocatedBtc,
                walletId: b.walletId ?? null,
                fundingMode: b.fundingMode,
                status: b.status,
                notes: b.notes ?? null,
              },
            });
        }
      }

      if (Array.isArray(body?.dcaEntries) && body.dcaEntries.length > 0) {
        for (const d of body.dcaEntries) {
          await tx
            .insert(dcaEntriesTable)
            .values({
              ...d,
              type: d.type ?? "BUY",
            })
            .onDuplicateKeyUpdate({
              set: {
                date: d.date,
                type: d.type ?? "BUY",
                btcAmount: d.btcAmount,
                fiatSpent: d.fiatSpent,
                fiatCurrency: d.fiatCurrency,
                pricePerBtc: d.pricePerBtc,
                walletId: d.walletId ?? null,
                bucketId: d.bucketId ?? null,
                notes: d.notes ?? null,
              },
            });
        }
      }

      if (
        Array.isArray(body?.dailySnapshots) &&
        body.dailySnapshots.length > 0
      ) {
        for (const s of body.dailySnapshots) {
          await tx
            .insert(dailySnapshotsTable)
            .values(s)
            .onDuplicateKeyUpdate({
              set: {
                timestamp: s.timestamp,
                grossBtc: s.grossBtc,
                netEquityBtc: s.netEquityBtc,
                spotBtc: s.spotBtc,
                collateralBtc: s.collateralBtc,
                debtUsd: s.debtUsd,
                btcPriceUsd: s.btcPriceUsd,
                usdToIdr: s.usdToIdr,
              },
            });
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menyimpan data ke MySQL",
      },
      { status: 500 }
    );
  }
}
