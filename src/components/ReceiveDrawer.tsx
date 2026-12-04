"use client";

import { useEffect, useState } from "react";
import { Check, Copy, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { DrawerModal } from "@/components/DrawerModal";
import { SUPPORTED_CHAINS } from "@/lib/chains";
import type { TrackedWallet } from "@/types";

interface ReceiveDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: TrackedWallet[];
  initialWalletId?: string;
}

export function ReceiveDrawer({
  open,
  onOpenChange,
  wallets,
  initialWalletId,
}: ReceiveDrawerProps) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setCopied(false);
      if (initialWalletId && wallets.some((w) => w.id === initialWalletId)) {
        setSelectedId(initialWalletId);
      } else if (wallets.length > 0) {
        setSelectedId(wallets[0].id);
      }
    }
  }, [open, initialWalletId, wallets]);

  const activeWallet =
    wallets.find((w) => w.id === selectedId) ?? wallets[0] ?? null;

  const handleCopy = async () => {
    if (!activeWallet) return;
    const text = activeWallet.address;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement("textarea");
        el.value = text;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore copy failure
    }
  };

  return (
    <DrawerModal
      open={open}
      onOpenChange={onOpenChange}
      title="Terima Crypto (Receive)"
      description="Scan QR atau salin alamat untuk mengirim cbBTC / BTCB ke wallet ini."
    >
      {!activeWallet ? (
        <div className="rounded-2xl bg-zinc-900 p-4 text-center text-xs text-zinc-400">
          Belum ada wallet yang ditambahkan. Tambahkan alamat wallet terlebih
          dahulu.
        </div>
      ) : (
        <div className="space-y-4">
          {wallets.length > 1 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Pilih Wallet / Tujuan
              </label>
              <select
                value={activeWallet.id}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setCopied(false);
                }}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* QR Card */}
          <div className="flex flex-col items-center rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-amber-400">
              <QrCode className="h-3.5 w-3.5" />
              <span>{activeWallet.label}</span>
            </div>

            <div className="rounded-2xl bg-white p-3.5 shadow-sm">
              <QRCodeSVG
                value={activeWallet.address}
                size={184}
                level="M"
                bgColor="#ffffff"
                fgColor="#09090b"
              />
            </div>

            <p className="mt-4 w-full break-all rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-center font-mono text-xs text-zinc-200 select-all">
              {activeWallet.address}
            </p>

            {/* Supported chains for this wallet */}
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {activeWallet.chains.map((cid) => {
                const chain = SUPPORTED_CHAINS[cid];
                if (!chain) return null;
                return (
                  <span
                    key={cid}
                    className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-[10px] font-medium text-zinc-300"
                  >
                    {chain.shortName} ({chain.tokens[0].symbol})
                  </span>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 active:scale-[0.99]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Alamat Tersalin!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Salin Alamat EVM
              </>
            )}
          </button>
        </div>
      )}
    </DrawerModal>
  );
}
