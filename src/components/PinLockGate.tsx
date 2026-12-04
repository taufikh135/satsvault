"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Delete, Lock } from "lucide-react";
import {
  getStoredPinHash,
  hashPin,
  isSessionUnlocked,
  setSessionUnlocked,
  subscribeLockChanges,
} from "@/lib/pin";

export function PinLockGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState(false);

  const syncLockState = () => {
    const hash = getStoredPinHash();
    const unlocked = isSessionUnlocked();
    setLocked(Boolean(hash) && !unlocked);
    setReady(true);
  };

  useEffect(() => {
    syncLockState();
    return subscribeLockChanges(syncLockState);
  }, []);

  const handleDigit = async (digit: string) => {
    if (pinInput.length >= 6) return;
    const next = pinInput + digit;
    setError(false);
    setPinInput(next);

    if (next.length === 6) {
      const stored = getStoredPinHash();
      const hashed = await hashPin(next);
      if (stored && hashed === stored) {
        setPinInput("");
        setSessionUnlocked(true);
      } else {
        setError(true);
        setTimeout(() => setPinInput(""), 350);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setPinInput((prev) => prev.slice(0, -1));
  };

  if (!ready) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-zinc-950 text-zinc-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-800 border-t-amber-500" />
        <p className="mt-3 text-xs">Memuat SatsVault...</p>
      </div>
    );
  }

  if (!locked) {
    return <>{children}</>;
  }

  const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "DEL"];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-zinc-950 px-6 text-zinc-100">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
        <Lock className="h-7 w-7" />
      </div>
      <h1 className="mt-4 text-lg font-bold tracking-tight">SatsVault Terkunci</h1>
      <p className="mt-1 text-xs text-zinc-400">
        Masukkan 6 digit PIN untuk membuka tabungan Anda
      </p>

      {/* 6-Dot Indicator */}
      <div className="mt-6 flex items-center gap-3">
        {Array.from({ length: 6 }).map((_, idx) => {
          const filled = idx < pinInput.length;
          return (
            <span
              key={idx}
              className={`h-3.5 w-3.5 rounded-full border transition-all ${
                error
                  ? "border-rose-500 bg-rose-500"
                  : filled
                    ? "border-amber-400 bg-amber-400 scale-110"
                    : "border-zinc-700 bg-zinc-900"
              }`}
            />
          );
        })}
      </div>

      {error && (
        <p className="mt-3 text-xs font-medium text-rose-400">
          PIN salah, silakan coba lagi.
        </p>
      )}

      {/* Mobile Keypad */}
      <div className="mt-8 grid w-full max-w-xs grid-cols-3 gap-3">
        {digits.map((item, idx) => {
          if (item === "") return <div key={idx} />;
          if (item === "DEL") {
            return (
              <button
                key={idx}
                type="button"
                onClick={handleBackspace}
                className="flex h-14 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-300 transition active:scale-95"
                aria-label="Hapus digit"
              >
                <Delete className="h-5 w-5" />
              </button>
            );
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleDigit(item)}
              className="flex h-14 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/90 font-mono text-xl font-semibold text-zinc-100 transition hover:bg-zinc-800 active:scale-95"
            >
              {item}
            </button>
          );
        })}
      </div>
    </div>
  );
}
