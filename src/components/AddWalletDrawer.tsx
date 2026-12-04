"use client";

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { DrawerModal } from "@/components/DrawerModal";
import { CHAIN_LIST } from "@/lib/chains";
import { repo } from "@/lib/repo";
import { generateId } from "@/lib/utils";
import type { SupportedChainId } from "@/types";

interface AddWalletDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded?: () => void;
}

export function AddWalletDrawer({
  open,
  onOpenChange,
  onAdded,
}: AddWalletDrawerProps) {
  const [label, setLabel] = useState("");
  const [addressInput, setAddressInput] = useState("");
  const [selectedChains, setSelectedChains] = useState<SupportedChainId[]>([
    8453, 56, 1, 42161,
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleChain = (chainId: SupportedChainId) => {
    setSelectedChains((prev) =>
      prev.includes(chainId)
        ? prev.filter((id) => id !== chainId)
        : [...prev, chainId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (selectedChains.length === 0) {
      setError("Pilih minimal 1 jaringan EVM.");
      return;
    }

    const trimmed = addressInput.trim();
    if (!trimmed) {
      setError("Masukkan alamat 0x... atau nama ENS (.eth).");
      return;
    }

    setLoading(true);
    try {
      let resolvedAddress = trimmed;
      if (!/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
        const res = await fetch(
          `/api/resolve-ens?input=${encodeURIComponent(trimmed)}`
        );
        if (!res.ok) {
          throw new Error("Alamat EVM atau ENS tidak valid.");
        }
        const data = await res.json();
        resolvedAddress = data.address;
      }

      await repo.addWallet({
        id: generateId(),
        address: resolvedAddress as `0x${string}`,
        label: label.trim() || "Wallet Tabungan",
        chains: selectedChains,
        createdAt: Date.now(),
      });

      setLabel("");
      setAddressInput("");
      onOpenChange(false);
      onAdded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah wallet");
    } finally {
      setLoading(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onOpenChange={onOpenChange}
      title="Tambah Wallet Watch-Only"
      description="Cukup masukkan alamat publik (0x... atau .eth). Tidak perlu private key."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-400">
            Label Wallet
          </label>
          <input
            type="text"
            placeholder="Contoh: Ledger Cold, Base Aave"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-400">
            Alamat EVM atau ENS
          </label>
          <input
            type="text"
            placeholder="0x... atau nama.eth"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium text-zinc-400">
            Jaringan yang Dipantau
          </label>
          <div className="grid grid-cols-2 gap-2">
            {CHAIN_LIST.map((chain) => {
              const active = selectedChains.includes(chain.chainId);
              return (
                <button
                  key={chain.chainId}
                  type="button"
                  onClick={() => toggleChain(chain.chainId)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                    active
                      ? "border-amber-500/60 bg-amber-500/10 text-amber-300"
                      : "border-zinc-800 bg-zinc-900 text-zinc-400"
                  }`}
                >
                  <span>{chain.name}</span>
                  <span className="text-[10px] opacity-75">
                    {chain.tokens.map((t) => t.symbol).join("/")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-[0.99] disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Simpan & Lacak Wallet
        </button>
      </form>
    </DrawerModal>
  );
}
