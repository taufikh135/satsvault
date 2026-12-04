"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bitcoin,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  RefreshCw,
  ShieldAlert,
  Target,
  Wallet,
  WifiOff,
} from "lucide-react";
import { repo } from "@/lib/repo";
import {
  getStoredPinHash,
  setSessionUnlocked,
  subscribeLockChanges,
} from "@/lib/pin";
import { cn } from "@/lib/utils";
import type { SavingsGoal } from "@/types";

interface AppShellProps {
  children: ReactNode;
  goal: SavingsGoal;
  isSyncing: boolean;
  isOnline: boolean;
  lastSyncedAt?: number;
  onSync: () => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/aave", label: "Aave", icon: ShieldAlert },
  { href: "/goals", label: "Tujuan & DCA", icon: Target },
  { href: "/wallets", label: "Wallet", icon: Wallet },
];

export function AppShell({
  children,
  goal,
  isSyncing,
  isOnline,
  lastSyncedAt,
  onSync,
}: AppShellProps) {
  const pathname = usePathname();
  const [hasPin, setHasPin] = useState(false);

  useEffect(() => {
    const updatePin = () => setHasPin(Boolean(getStoredPinHash()));
    updatePin();
    return subscribeLockChanges(updatePin);
  }, []);

  const toggleUnit = async () => {
    await repo.updateGoal({
      displayUnit: goal.displayUnit === "BTC" ? "SATS" : "BTC",
    });
  };

  const toggleFiat = async () => {
    await repo.updateGoal({
      preferredFiat: goal.preferredFiat === "IDR" ? "USD" : "IDR",
    });
  };

  const toggleHide = async () => {
    await repo.updateGoal({
      hideBalances: !goal.hideBalances,
    });
  };

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100 pb-24">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <Bitcoin className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-zinc-50">
                  SatsVault
                </span>
                {!isOnline && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-300">
                    <WifiOff className="h-3 w-3" /> Offline
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400">
                {lastSyncedAt
                  ? `Sync: ${new Date(lastSyncedAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : "Bitcoin Standard"}
              </p>
            </div>
          </div>

          {/* Quick Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleUnit}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-amber-400 transition active:scale-95"
              title="Ubah unit BTC / Sats"
            >
              {goal.displayUnit}
            </button>
            <button
              type="button"
              onClick={toggleFiat}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 transition active:scale-95"
              title="Ubah mata uang IDR / USD"
            >
              {goal.preferredFiat}
            </button>
            <button
              type="button"
              onClick={toggleHide}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:text-zinc-100 active:scale-95"
              aria-label="Sembunyikan saldo"
            >
              {goal.hideBalances ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onSync}
              disabled={isSyncing}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 transition hover:text-amber-400 active:scale-95 disabled:opacity-50"
              aria-label="Sinkronisasi on-chain"
            >
              <RefreshCw
                className={cn("h-4 w-4", isSyncing && "animate-spin text-amber-400")}
              />
            </button>
            {hasPin && (
              <button
                type="button"
                onClick={() => setSessionUnlocked(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:text-amber-400 active:scale-95"
                aria-label="Kunci aplikasi"
                title="Kunci aplikasi"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-2xl px-4 pt-4">{children}</main>

      {/* Mobile-First Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800/90 bg-zinc-950/95 pb-safe backdrop-blur-md">
        <div className="mx-auto grid max-w-2xl grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition",
                  active
                    ? "text-amber-400"
                    : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
