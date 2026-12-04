import Dexie, { type Table } from "dexie";
import type {
  DailySnapshot,
  DcaEntry,
  PendingDcaTopUp,
  PortfolioSnapshot,
  SavingsBucket,
  SavingsGoal,
  TrackedWallet,
} from "@/types";

export class SatsVaultDB extends Dexie {
  wallets!: Table<TrackedWallet, string>;
  goals!: Table<SavingsGoal, string>;
  buckets!: Table<SavingsBucket, string>;
  dcaEntries!: Table<DcaEntry, string>;
  snapshots!: Table<PortfolioSnapshot, string>;
  dailySnapshots!: Table<DailySnapshot, string>;
  pendingTopUps!: Table<PendingDcaTopUp, string>;

  constructor() {
    super("satsvault-db");
    this.version(1).stores({
      wallets: "id, address, createdAt",
      goals: "id",
      buckets: "id, status, createdAt",
      dcaEntries: "id, date, walletId, bucketId, createdAt",
      snapshots: "id, timestamp",
    });
    this.version(2).stores({
      wallets: "id, address, createdAt",
      goals: "id",
      buckets: "id, status, createdAt",
      dcaEntries: "id, date, walletId, bucketId, createdAt",
      snapshots: "id, timestamp",
      dailySnapshots: "date, timestamp",
    });
    this.version(3).stores({
      wallets: "id, address, createdAt",
      goals: "id",
      buckets: "id, status, createdAt",
      dcaEntries: "id, date, walletId, bucketId, createdAt",
      snapshots: "id, timestamp",
      dailySnapshots: "date, timestamp",
      pendingTopUps: "id, walletId, detectedAt",
    });
    this.version(4).stores({
      wallets: "id, address, createdAt",
      goals: "id",
      buckets: "id, status, createdAt",
      dcaEntries: "id, date, walletId, bucketId, txHash, createdAt",
      snapshots: "id, timestamp",
      dailySnapshots: "date, timestamp",
      pendingTopUps: "id, walletId, detectedAt",
    });
  }
}

export const db = new SatsVaultDB();

export const DEFAULT_GOAL: SavingsGoal = {
  id: "default",
  targetBtc: 0.1,
  preferredFiat: "IDR",
  displayUnit: "BTC",
  hideBalances: false,
  hfAlertThreshold: 1.8,
};

export async function ensureDefaultGoal(): Promise<SavingsGoal> {
  const existing = await db.goals.get("default");
  if (existing) return existing;
  await db.goals.put(DEFAULT_GOAL);
  return DEFAULT_GOAL;
}

export async function exportAllData(): Promise<string> {
  const [wallets, goals, buckets, dcaEntries, dailySnapshots] =
    await Promise.all([
      db.wallets.toArray(),
      db.goals.toArray(),
      db.buckets.toArray(),
      db.dcaEntries.toArray(),
      db.dailySnapshots.toArray(),
    ]);
  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      wallets,
      goals,
      buckets,
      dcaEntries,
      dailySnapshots,
    },
    null,
    2
  );
}

export async function importAllData(jsonString: string): Promise<void> {
  const parsed = JSON.parse(jsonString);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Format file backup tidak valid");
  }

  await db.transaction(
    "rw",
    [db.wallets, db.goals, db.buckets, db.dcaEntries, db.dailySnapshots],
    async () => {
      if (Array.isArray(parsed.wallets)) {
        await db.wallets.clear();
        if (parsed.wallets.length > 0) await db.wallets.bulkPut(parsed.wallets);
      }
      if (Array.isArray(parsed.goals)) {
        await db.goals.clear();
        if (parsed.goals.length > 0) await db.goals.bulkPut(parsed.goals);
      }
      if (Array.isArray(parsed.buckets)) {
        await db.buckets.clear();
        if (parsed.buckets.length > 0) await db.buckets.bulkPut(parsed.buckets);
      }
      if (Array.isArray(parsed.dcaEntries)) {
        await db.dcaEntries.clear();
        if (parsed.dcaEntries.length > 0) {
          await db.dcaEntries.bulkPut(parsed.dcaEntries);
        }
      }
      if (Array.isArray(parsed.dailySnapshots)) {
        await db.dailySnapshots.clear();
        if (parsed.dailySnapshots.length > 0) {
          await db.dailySnapshots.bulkPut(parsed.dailySnapshots);
        }
      }
    }
  );

  if (typeof navigator === "undefined" || navigator.onLine) {
    await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        replace: true,
        wallets: parsed.wallets ?? [],
        goals: parsed.goals ?? [],
        buckets: parsed.buckets ?? [],
        dcaEntries: parsed.dcaEntries ?? [],
        dailySnapshots: parsed.dailySnapshots ?? [],
      }),
    });
  }
}
