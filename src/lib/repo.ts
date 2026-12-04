import { db, DEFAULT_GOAL } from "@/lib/db";
import type {
  DailySnapshot,
  DcaEntry,
  PendingDcaTopUp,
  SavingsBucket,
  SavingsGoal,
  TrackedWallet,
} from "@/types";

async function postMutate(action: string, payload: unknown): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  try {
    await fetch("/api/mutate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
  } catch {
    // Offline or transient network error; local cache still holds the change
  }
}

export async function hydrateFromMysql(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;

  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) return false;

    const remote = await res.json();
    const remoteWallets: TrackedWallet[] = remote.wallets ?? [];
    const remoteBuckets: SavingsBucket[] = remote.buckets ?? [];
    const remoteDca: DcaEntry[] = remote.dcaEntries ?? [];
    const remoteSnapshots: DailySnapshot[] = remote.dailySnapshots ?? [];
    const remoteTopUps: PendingDcaTopUp[] = remote.pendingTopUps ?? [];
    const remoteGoal: SavingsGoal = remote.goal ?? DEFAULT_GOAL;

    // Auto-migrate existing local IndexedDB data if MySQL is empty
    const isRemoteEmpty =
      remoteWallets.length === 0 &&
      remoteBuckets.length === 0 &&
      remoteDca.length === 0;

    if (isRemoteEmpty) {
      const [localWallets, localGoals, localBuckets, localDca, localSnaps] =
        await Promise.all([
          db.wallets.toArray(),
          db.goals.toArray(),
          db.buckets.toArray(),
          db.dcaEntries.toArray(),
          db.dailySnapshots.toArray(),
        ]);

      if (
        localWallets.length > 0 ||
        localBuckets.length > 0 ||
        localDca.length > 0
      ) {
        await fetch("/api/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            replace: false,
            wallets: localWallets,
            goals: localGoals,
            buckets: localBuckets,
            dcaEntries: localDca,
            dailySnapshots: localSnaps,
          }),
        });
        return true;
      }
    }

    await db.transaction(
      "rw",
      [
        db.wallets,
        db.goals,
        db.buckets,
        db.dcaEntries,
        db.dailySnapshots,
        db.pendingTopUps,
      ],
      async () => {
        await db.wallets.clear();
        if (remoteWallets.length > 0) await db.wallets.bulkPut(remoteWallets);

        await db.goals.put(remoteGoal);

        await db.buckets.clear();
        if (remoteBuckets.length > 0) await db.buckets.bulkPut(remoteBuckets);

        await db.dcaEntries.clear();
        if (remoteDca.length > 0) await db.dcaEntries.bulkPut(remoteDca);

        await db.dailySnapshots.clear();
        if (remoteSnapshots.length > 0) {
          await db.dailySnapshots.bulkPut(remoteSnapshots);
        }

        await db.pendingTopUps.clear();
        if (remoteTopUps.length > 0) {
          await db.pendingTopUps.bulkPut(remoteTopUps);
        }
      }
    );

    return true;
  } catch {
    return false;
  }
}

export const repo = {
  async addWallet(wallet: TrackedWallet) {
    await db.wallets.add(wallet);
    await postMutate("addWallet", wallet);
  },

  async deleteWallet(id: string) {
    await db.wallets.delete(id);
    await postMutate("deleteWallet", { id });
  },

  async updateGoal(patch: Partial<SavingsGoal>) {
    await db.goals.update("default", patch);
    await postMutate("updateGoal", patch);
  },

  async addBucket(bucket: SavingsBucket) {
    await db.buckets.add(bucket);
    await postMutate("addBucket", bucket);
  },

  async updateBucket(id: string, patch: Partial<SavingsBucket>) {
    await db.buckets.update(id, patch);
    await postMutate("updateBucket", { id, ...patch });
  },

  async deleteBucket(id: string) {
    await db.buckets.delete(id);
    await postMutate("deleteBucket", { id });
  },

  async addDca(entry: DcaEntry) {
    await db.transaction("rw", [db.dcaEntries, db.buckets], async () => {
      await db.dcaEntries.add({
        ...entry,
        type: entry.type ?? "BUY",
      });
      if (entry.bucketId) {
        const bucket = await db.buckets.get(entry.bucketId);
        if (bucket) {
          const isSell = entry.type === "SELL";
          await db.buckets.update(entry.bucketId, {
            allocatedBtc: isSell
              ? Math.max(0, bucket.allocatedBtc - entry.btcAmount)
              : bucket.allocatedBtc + entry.btcAmount,
          });
        }
      }
    });
    await postMutate("addDca", entry);
  },

  async deleteDca(id: string) {
    await db.dcaEntries.delete(id);
    await postMutate("deleteDca", { id });
  },

  async saveDailySnapshot(snapshot: DailySnapshot) {
    await postMutate("saveDailySnapshot", snapshot);
  },

  async savePendingTopUps(items: PendingDcaTopUp[]) {
    if (items.length === 0) return;
    await postMutate("savePendingTopUps", items);
  },

  async recordTopUp(item: PendingDcaTopUp, dcaEntry: DcaEntry) {
    const incrementBucket = Boolean(item.bucketId && !item.walletId);
    await db.transaction(
      "rw",
      [db.dcaEntries, db.buckets, db.pendingTopUps],
      async () => {
        await db.dcaEntries.add(dcaEntry);
        if (incrementBucket && item.bucketId) {
          const bucket = await db.buckets.get(item.bucketId);
          if (bucket) {
            await db.buckets.update(item.bucketId, {
              allocatedBtc: bucket.allocatedBtc + item.deltaBtc,
            });
          }
        }
        await db.pendingTopUps.delete(item.id);
      }
    );
    await postMutate("recordTopUp", {
      dcaEntry,
      topUpId: item.id,
      incrementBucket,
    });
  },

  async dismissTopUp(id: string) {
    await db.pendingTopUps.delete(id);
    await postMutate("dismissTopUp", { id });
  },
};
