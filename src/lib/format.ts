import type { DisplayUnit, FiatCurrency } from "@/types";

const SATS_PER_BTC = 100_000_000;

export function btcToSats(btc: number): number {
  return Math.round(btc * SATS_PER_BTC);
}

export function satsToBtc(sats: number): number {
  return sats / SATS_PER_BTC;
}

export function formatBtcOrSats(
  btc: number,
  unit: DisplayUnit,
  hidden = false
): string {
  if (hidden) return unit === "BTC" ? "•••• BTC" : "•••• sats";
  if (unit === "SATS") {
    return `${btcToSats(btc).toLocaleString("id-ID")} sats`;
  }
  if (Math.abs(btc) < 0.0001 && btc !== 0) {
    return `${btc.toFixed(8)} BTC`;
  }
  return `${btc.toLocaleString("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 8,
  })} BTC`;
}

export function formatFiat(
  amountUsd: number,
  currency: FiatCurrency,
  usdToIdr: number,
  hidden = false
): string {
  if (hidden) return currency === "IDR" ? "Rp ••••••" : "$••••";
  if (currency === "IDR") {
    const idr = amountUsd * usdToIdr;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(idr);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountUsd);
}

export function formatRawFiat(
  amount: number,
  currency: FiatCurrency,
  hidden = false
): string {
  if (hidden) return currency === "IDR" ? "Rp ••••••" : "$••••";
  if (currency === "IDR") {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(amount);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatHealthFactor(hf: number | null): string {
  if (hf === null || !Number.isFinite(hf) || hf > 100) return "∞";
  return hf.toFixed(2);
}

export function getHealthStatus(hf: number | null): {
  label: string;
  colorClass: string;
  bgClass: string;
} {
  if (hf === null || !Number.isFinite(hf) || hf >= 99) {
    return {
      label: "Bebas Hutang",
      colorClass: "text-emerald-400",
      bgClass: "bg-emerald-500/15 border-emerald-500/30",
    };
  }
  if (hf >= 2.0) {
    return {
      label: "Aman",
      colorClass: "text-emerald-400",
      bgClass: "bg-emerald-500/15 border-emerald-500/30",
    };
  }
  if (hf >= 1.5) {
    return {
      label: "Waspada",
      colorClass: "text-amber-400",
      bgClass: "bg-amber-500/15 border-amber-500/30",
    };
  }
  return {
    label: "Bahaya",
    colorClass: "text-rose-400",
    bgClass: "bg-rose-500/15 border-rose-500/30",
  };
}

export function shortenAddress(address: string): string {
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatTimeHHMM(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "";
  return new Date(timestamp).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
