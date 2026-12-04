"use client";

import { useEffect, useMemo, useState } from "react";
import { TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatBtcOrSats, formatFiat } from "@/lib/format";
import { getMilestoneProgress } from "@/lib/milestones";
import type { DailySnapshot, DcaEntry, DisplayUnit, FiatCurrency } from "@/types";

interface SavingsChartProps {
  dailySnapshots: DailySnapshot[];
  dcaEntries: DcaEntry[];
  displayUnit: DisplayUnit;
  preferredFiat: FiatCurrency;
  btcPriceUsd: number;
  usdToIdr: number;
  hideBalances: boolean;
}

type RangeKey = "7D" | "30D" | "ALL";

export function SavingsChart({
  dailySnapshots,
  dcaEntries,
  displayUnit,
  preferredFiat,
  btcPriceUsd,
  usdToIdr,
  hideBalances,
}: SavingsChartProps) {
  const [range, setRange] = useState<RangeKey>("30D");
  const [chartMode, setChartMode] = useState<"CRYPTO" | "FIAT">("CRYPTO");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const points = useMemo(() => {
    let raw: { date: string; value: number }[] = [];

    if (dailySnapshots.length >= 2) {
      raw = dailySnapshots.map((s) => ({
        date: s.date,
        value:
          chartMode === "FIAT" ? s.netEquityBtc * s.btcPriceUsd : s.netEquityBtc,
      }));
    } else if (dcaEntries.length > 0) {
      const sorted = [...dcaEntries].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      let running = 0;
      const byDate = new Map<string, number>();
      for (const entry of sorted) {
        running = Math.max(
          0,
          running + (entry.type === "SELL" ? -entry.btcAmount : entry.btcAmount)
        );
        byDate.set(entry.date, running);
      }
      raw = Array.from(byDate.entries()).map(([date, btcVal]) => ({
        date,
        value: chartMode === "FIAT" ? btcVal * btcPriceUsd : btcVal,
      }));
    } else if (dailySnapshots.length === 1) {
      const s = dailySnapshots[0];
      raw = [
        {
          date: s.date,
          value:
            chartMode === "FIAT"
              ? s.netEquityBtc * s.btcPriceUsd
              : s.netEquityBtc,
        },
      ];
    }

    if (range === "7D" && raw.length > 7) return raw.slice(-7);
    if (range === "30D" && raw.length > 30) return raw.slice(-30);
    return raw;
  }, [dailySnapshots, dcaEntries, range, chartMode, btcPriceUsd]);

  const latest = points.length > 0 ? points[points.length - 1].value : 0;
  const first = points.length > 0 ? points[0].value : 0;
  const delta = latest - first;

  const latestBtc =
    chartMode === "FIAT" && btcPriceUsd > 0 ? latest / btcPriceUsd : latest;
  const { nextMilestone } = getMilestoneProgress(latestBtc);
  const milestoneLineValue =
    chartMode === "FIAT"
      ? nextMilestone.btc * btcPriceUsd
      : nextMilestone.btc;

  const formatChartValue = (val: number) =>
    chartMode === "FIAT"
      ? formatFiat(val, preferredFiat, usdToIdr, hideBalances)
      : formatBtcOrSats(val, displayUnit, hideBalances);

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Pertumbuhan Tabungan
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-xl bg-zinc-950 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setChartMode("CRYPTO")}
              className={`rounded-lg px-2 py-1 font-medium transition ${
                chartMode === "CRYPTO"
                  ? "bg-zinc-800 text-amber-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {displayUnit}
            </button>
            <button
              type="button"
              onClick={() => setChartMode("FIAT")}
              className={`rounded-lg px-2 py-1 font-medium transition ${
                chartMode === "FIAT"
                  ? "bg-zinc-800 text-amber-400"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {preferredFiat}
            </button>
          </div>
          <div className="flex items-center gap-0.5 rounded-xl bg-zinc-950 p-0.5 text-[11px]">
            {(["7D", "30D", "ALL"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`rounded-lg px-2 py-1 font-medium transition ${
                  range === key
                    ? "bg-amber-500 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {key === "7D" ? "7H" : key === "30D" ? "30H" : "Semua"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="mt-3 rounded-2xl bg-zinc-950/60 p-4 text-center text-xs text-zinc-400">
          Grafik akan otomatis terbentuk dari snapshot harian setiap kali Anda
          melakukan sync atau mencatat Jurnal DCA.
        </div>
      ) : (
        <div className="mt-3">
          <div className="mb-2 flex items-baseline justify-between text-xs">
            <span className="font-mono font-semibold text-zinc-100">
              {formatChartValue(latest)}
            </span>
            {points.length > 1 && (
              <span
                className={`font-mono text-[11px] font-medium ${
                  delta >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {delta >= 0 ? "+" : ""}
                {formatChartValue(delta)}
              </span>
            )}
          </div>

          <div className="h-40 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={points}
                  margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#27272a"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#71717a", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: string) => v.slice(5)}
                  />
                  <YAxis
                    tick={{ fill: "#71717a", fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    domain={[
                      "auto",
                      (dataMax: number) => Math.max(dataMax, milestoneLineValue),
                    ]}
                    tickFormatter={(v: number) =>
                      hideBalances
                        ? "••"
                        : chartMode === "FIAT"
                          ? preferredFiat === "IDR"
                            ? `${Math.round((v * usdToIdr) / 1_000_000)}jt`
                            : `$${Math.round(v)}`
                          : displayUnit === "SATS"
                            ? `${Math.round((v * 100_000_000) / 1000)}k`
                            : v.toFixed(3)
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#09090b",
                      borderColor: "#27272a",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#f4f4f5",
                    }}
                    formatter={(value) => [
                      formatChartValue(Number(value ?? 0)),
                      "Tabungan",
                    ]}
                    labelFormatter={(label) => `Tanggal: ${label}`}
                  />
                  <ReferenceLine
                    y={milestoneLineValue}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    strokeOpacity={0.75}
                    label={{
                      value: `Milestone: ${nextMilestone.title}`,
                      position: "insideTopRight",
                      fill: "#fbbf24",
                      fontSize: 10,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#f7931a"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#f7931a", strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: "#fbbf24" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-xl bg-zinc-950/40" />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
