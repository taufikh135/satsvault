import { eq, sql } from "drizzle-orm";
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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, payload } = body ?? {};

    switch (action) {
      case "addWallet": {
        await mysqlDb.insert(walletsTable).values(payload);
        break;
      }
      case "deleteWallet": {
        await mysqlDb
          .delete(walletsTable)
          .where(eq(walletsTable.id, payload.id));
        break;
      }
      case "updateGoal": {
        await mysqlDb
          .update(goalsTable)
          .set(payload)
          .where(eq(goalsTable.id, "default"));
        break;
      }
      case "addBucket": {
        await mysqlDb.insert(bucketsTable).values(payload);
        break;
      }
      case "updateBucket": {
        const { id, ...fields } = payload;
        await mysqlDb
          .update(bucketsTable)
          .set(fields)
          .where(eq(bucketsTable.id, id));
        break;
      }
      case "deleteBucket": {
        await mysqlDb
          .delete(bucketsTable)
          .where(eq(bucketsTable.id, payload.id));
        break;
      }
      case "addDca": {
        await mysqlDb.transaction(async (tx) => {
          await tx.insert(dcaEntriesTable).values({
            ...payload,
            type: payload.type ?? "BUY",
          });
          if (payload.bucketId) {
            const isSell = payload.type === "SELL";
            await tx
              .update(bucketsTable)
              .set({
                allocatedBtc: isSell
                  ? sql`GREATEST(0, ${bucketsTable.allocatedBtc} - ${payload.btcAmount})`
                  : sql`${bucketsTable.allocatedBtc} + ${payload.btcAmount}`,
              })
              .where(eq(bucketsTable.id, payload.bucketId));
          }
        });
        break;
      }
      case "deleteDca": {
        await mysqlDb
          .delete(dcaEntriesTable)
          .where(eq(dcaEntriesTable.id, payload.id));
        break;
      }
      case "saveDailySnapshot": {
        await mysqlDb
          .insert(dailySnapshotsTable)
          .values(payload)
          .onDuplicateKeyUpdate({
            set: {
              timestamp: payload.timestamp,
              grossBtc: payload.grossBtc,
              netEquityBtc: payload.netEquityBtc,
              spotBtc: payload.spotBtc,
              collateralBtc: payload.collateralBtc,
              debtUsd: payload.debtUsd,
              btcPriceUsd: payload.btcPriceUsd,
              usdToIdr: payload.usdToIdr,
            },
          });
        break;
      }
      case "savePendingTopUps": {
        if (Array.isArray(payload) && payload.length > 0) {
          await mysqlDb.insert(pendingTopUpsTable).values(payload);
        }
        break;
      }
      case "recordTopUp": {
        const { dcaEntry, topUpId, incrementBucket } = payload;
        await mysqlDb.transaction(async (tx) => {
          await tx.insert(dcaEntriesTable).values(dcaEntry);
          if (incrementBucket && dcaEntry.bucketId) {
            await tx
              .update(bucketsTable)
              .set({
                allocatedBtc: sql`${bucketsTable.allocatedBtc} + ${dcaEntry.btcAmount}`,
              })
              .where(eq(bucketsTable.id, dcaEntry.bucketId));
          }
          await tx
            .delete(pendingTopUpsTable)
            .where(eq(pendingTopUpsTable.id, topUpId));
        });
        break;
      }
      case "dismissTopUp": {
        await mysqlDb
          .delete(pendingTopUpsTable)
          .where(eq(pendingTopUpsTable.id, payload.id));
        break;
      }
      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal memperbarui data MySQL",
      },
      { status: 500 }
    );
  }
}
