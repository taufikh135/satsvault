"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  Lock,
  Plus,
  QrCode,
  Settings,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { AddWalletDrawer } from "@/components/AddWalletDrawer";
import { AppShell } from "@/components/AppShell";
import { ConfirmDrawer } from "@/components/ConfirmDrawer";
import { PushNotificationCard } from "@/components/PushNotificationCard";
import { ReceiveDrawer } from "@/components/ReceiveDrawer";
import { usePortfolioSync } from "@/hooks/usePortfolioSync";
import { exportAllData, importAllData } from "@/lib/db";
import { formatBtcOrSats, shortenAddress } from "@/lib/format";
import { repo } from "@/lib/repo";
import {
  getStoredPinHash,
  hashPin,
  setSessionUnlocked,
  setStoredPinHash,
  subscribeLockChanges,
} from "@/lib/pin";

export default function WalletsPage() {
  const { wallets, goal, snapshot, isSyncing, isOnline, syncNow } =
    usePortfolioSync();

  const [addOpen, setAddOpen] = useState(false);
  const [receiveWalletId, setReceiveWalletId] = useState<string | null>(null);
  const [walletToDelete, setWalletToDelete] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [targetInput, setTargetInput] = useState("");
  const [buyTargetInput, setBuyTargetInput] = useState("");
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [hasPin, setHasPin] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const update = () => setHasPin(Boolean(getStoredPinHash()));
    update();
    return subscribeLockChanges(update);
  }, []);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pinInput)) {
      setPinMsg("PIN harus terdiri dari tepat 6 digit angka.");
      return;
    }
    const hashed = await hashPin(pinInput);
    setStoredPinHash(hashed);
    setSessionUnlocked(true);
    setPinInput("");
    setPinMsg("PIN 6-digit berhasil diaktifkan.");
  };

  const handleRemovePin = () => {
    setStoredPinHash(null);
    setPinMsg("Kunci PIN berhasil dinonaktifkan.");
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetInput);
    if (num > 0) {
      await repo.updateGoal({ targetBtc: num });
      setTargetInput("");
      setBackupMessage("Target utama BTC berhasil diperbarui.");
    }
  };

  const handleExport = async () => {
    const json = await exportAllData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `satsvault-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage("File backup JSON berhasil diunduh.");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importAllData(text);
      setBackupMessage("Data berhasil dipulihkan! Sedang sinkronisasi...");
      syncNow();
    } catch (err) {
      setBackupMessage(
        err instanceof Error ? err.message : "Gagal mengimpor file backup."
      );
    } finally {
      e.target.value = "";
    }
  };

  return (
    <AppShell
      goal={goal}
      isSyncing={isSyncing}
      isOnline={isOnline}
      lastSyncedAt={snapshot?.timestamp}
      onSync={syncNow}
    >
      <div className="space-y-4">
        {/* Header & Add Button */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-amber-400" />
            <h1 className="text-base font-bold text-zinc-50">
              Wallet Watch-Only
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Wallet
          </button>
        </div>

        {/* Wallet List */}
        {wallets.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 p-6 text-center text-xs text-zinc-400">
            Belum ada alamat wallet yang ditambahkan.
          </div>
        ) : (
          <div className="space-y-3">
            {wallets.map((w) => {
              const synced = snapshot?.wallets.find((sw) => sw.walletId === w.id);
              return (
                <div
                  key={w.id}
                  className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-zinc-100">
                        {w.label}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-zinc-400">
                        {shortenAddress(w.address)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setReceiveWalletId(w.id)}
                        className="rounded-lg p-1.5 text-amber-400 hover:bg-zinc-800"
                        title="Terima crypto (QR & Salin alamat)"
                      >
                        <QrCode className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWalletToDelete({ id: w.id, label: w.label })
                        }
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                        title="Hapus wallet"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {synced && synced.chains.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-zinc-800/80 pt-3">
                      {synced.chains.map((c) => (
                        <div
                          key={c.chainId}
                          className="flex items-center justify-between rounded-xl bg-zinc-950/60 px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-zinc-300">
                            {c.chainName}{" "}
                            <span className="text-zinc-500">({c.symbol})</span>
                          </span>
                          <div className="text-right font-mono">
                            <span className="text-zinc-100">
                              Spot:{" "}
                              {formatBtcOrSats(
                                c.spotBalanceBtc,
                                goal.displayUnit,
                                goal.hideBalances
                              )}
                            </span>
                            {c.aaveCollateralBtc > 0 && (
                              <span className="ml-2 text-amber-400">
                                • Aave:{" "}
                                {formatBtcOrSats(
                                  c.aaveCollateralBtc,
                                  goal.displayUnit,
                                  goal.hideBalances
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Settings & Target BTC */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Pengaturan Target & Backup
            </h2>
          </div>

          <form onSubmit={handleSaveTarget} className="mt-3 flex gap-2">
            <input
              type="number"
              step="any"
              placeholder={`Target saat ini: ${goal.targetBtc} BTC`}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              Ubah Target
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const val = Number(buyTargetInput);
              await repo.updateGoal({
                buyTargetIdr: val > 0 ? val : undefined,
              });
              setBuyTargetInput("");
              setBackupMessage(
                val > 0
                  ? "Target harga beli BTC (Buy the Dip) disimpan."
                  : "Target harga beli BTC dinonaktifkan."
              );
            }}
            className="mt-2.5 flex gap-2"
          >
            <input
              type="number"
              step="any"
              placeholder={
                goal.buyTargetIdr
                  ? `Alert Buy-the-Dip: Rp ${goal.buyTargetIdr.toLocaleString("id-ID")}`
                  : "Alert harga beli BTC (IDR, opsional)"
              }
              value={buyTargetInput}
              onChange={(e) => setBuyTargetInput(e.target.value)}
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              Set Alert
            </button>
          </form>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 text-xs font-medium text-zinc-200 hover:border-zinc-700"
            >
              <Download className="h-3.5 w-3.5 text-amber-400" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 text-xs font-medium text-zinc-200 hover:border-zinc-700"
            >
              <Upload className="h-3.5 w-3.5 text-emerald-400" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
          </div>

          {backupMessage && (
            <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              {backupMessage}
            </p>
          )}
        </section>

        {/* Local 6-Digit PIN Security */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Keamanan PIN Lokal (6-Digit)
              </h2>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                hasPin
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-zinc-800 text-zinc-400"
              }`}
            >
              {hasPin ? "Aktif" : "Nonaktif"}
            </span>
          </div>

          <form onSubmit={handleSavePin} className="mt-3 flex gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder={hasPin ? "Ubah PIN (6 angka)" : "Buat PIN 6 angka"}
              value={pinInput}
              onChange={(e) =>
                setPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs tracking-widest text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              {hasPin ? "Ubah PIN" : "Aktifkan"}
            </button>
          </form>

          {hasPin && (
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() => setSessionUnlocked(false)}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700"
              >
                Kunci Sekarang
              </button>
              <button
                type="button"
                onClick={handleRemovePin}
                className="flex-1 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
              >
                Matikan PIN
              </button>
            </div>
          )}

          {pinMsg && (
            <p className="mt-2.5 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              {pinMsg}
            </p>
          )}
        </section>

        <PushNotificationCard />
      </div>

      <AddWalletDrawer
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdded={syncNow}
      />

      <ReceiveDrawer
        open={Boolean(receiveWalletId)}
        onOpenChange={(open) => {
          if (!open) setReceiveWalletId(null);
        }}
        wallets={wallets}
        initialWalletId={receiveWalletId ?? undefined}
      />

      <ConfirmDrawer
        open={Boolean(walletToDelete)}
        onOpenChange={(open) => {
          if (!open) setWalletToDelete(null);
        }}
        title="Hapus Wallet?"
        description={`Yakin ingin menghapus wallet "${walletToDelete?.label ?? ""}" dari daftar pantauan?`}
        onConfirm={async () => {
          if (walletToDelete) {
            await repo.deleteWallet(walletToDelete.id);
            syncNow();
          }
        }}
      />
    </AppShell>
  );
}
