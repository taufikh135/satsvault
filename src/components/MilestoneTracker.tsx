"use client";

import { useState, type ComponentType } from "react";
import {
  Anchor,
  Award,
  Bitcoin,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crown,
  Flame,
  Gem,
  Medal,
  Rocket,
  Shield,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { formatBtcOrSats, formatFiat } from "@/lib/format";
import {
  getMilestoneProgress,
  MILESTONES,
  type MilestoneIconKey,
} from "@/lib/milestones";
import type { DisplayUnit, FiatCurrency } from "@/types";

const ICON_MAP: Record<MilestoneIconKey, ComponentType<{ className?: string }>> =
  {
    sprout: Sprout,
    flame: Flame,
    coins: Coins,
    sparkles: Sparkles,
    zap: Zap,
    gem: Gem,
    shield: Shield,
    compass: Compass,
    anchor: Anchor,
    trending: TrendingUp,
    medal: Medal,
    star: Star,
    award: Award,
    shieldCheck: ShieldCheck,
    trophy: Trophy,
    rocket: Rocket,
    crown: Crown,
    bitcoin: Bitcoin,
  };

interface MilestoneTrackerProps {
  netEquityBtc: number;
  displayUnit: DisplayUnit;
  preferredFiat: FiatCurrency;
  btcPriceUsd: number;
  usdToIdr: number;
  hideBalances: boolean;
}

export function MilestoneTracker({
  netEquityBtc,
  displayUnit,
  preferredFiat,
  btcPriceUsd,
  usdToIdr,
  hideBalances,
}: MilestoneTrackerProps) {
  const [showAll, setShowAll] = useState(false);

  const { unlockedCount, nextMilestone, progressPct, remainingBtc } =
    getMilestoneProgress(netEquityBtc);
  const remainingUsd = remainingBtc * btcPriceUsd;

  const visibleMilestones = showAll
    ? MILESTONES
    : (() => {
        const start = Math.max(
          0,
          Math.min(MILESTONES.length - 8, unlockedCount - 2)
        );
        return MILESTONES.slice(start, start + 8);
      })();

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Milestone Bitcoin Standard
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
          <Flame className="h-3 w-3" />
          {unlockedCount}/{MILESTONES.length} Tercapai
        </span>
      </div>

      {/* Next Milestone Progress */}
      <div className="mt-3 rounded-2xl bg-zinc-950/70 p-3.5">
        <div className="flex items-baseline justify-between text-xs">
          <div>
            <span className="text-zinc-400">Target Berikutnya: </span>
            <span className="font-bold text-amber-400">
              {nextMilestone.title} ({nextMilestone.subtitle})
            </span>
          </div>
          <span className="font-mono font-semibold text-zinc-200">
            {progressPct.toFixed(0)}%
          </span>
        </div>

        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <p className="mt-2 text-[11px] text-zinc-400">
          {remainingBtc === 0 ? (
            <span className="font-medium text-emerald-400">
              Semua milestone utama sudah tercapai! Keep stacking!
            </span>
          ) : (
            <>
              Kurang{" "}
              <span className="font-mono font-semibold text-zinc-200">
                {formatBtcOrSats(remainingBtc, displayUnit, hideBalances)}
              </span>{" "}
              {btcPriceUsd > 0 && (
                <>
                  (≈{" "}
                  {formatFiat(
                    remainingUsd,
                    preferredFiat,
                    usdToIdr,
                    hideBalances
                  )}
                  )
                </>
              )}{" "}
              lagi.
            </>
          )}
        </p>
      </div>

      {/* Milestone Badges Grid */}
      <div className="mt-3 grid grid-cols-4 gap-2">
        {visibleMilestones.map((m) => {
          const unlocked = netEquityBtc >= m.btc;
          const IconComponent = ICON_MAP[m.icon];

          return (
            <div
              key={m.btc}
              className={`relative flex flex-col items-center rounded-2xl border p-2 text-center transition ${
                unlocked
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-zinc-800/80 bg-zinc-950/50 text-zinc-500"
              }`}
            >
              {unlocked && (
                <span className="absolute top-1.5 right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full ${
                  unlocked
                    ? "bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/30"
                    : "bg-zinc-800/80 text-zinc-500"
                }`}
              >
                <IconComponent className="h-3.5 w-3.5" />
              </div>
              <span className="mt-1.5 font-mono text-[11px] font-bold">
                {m.title}
              </span>
              <span className="mt-0.5 line-clamp-1 text-[9px] opacity-80">
                {m.subtitle}
              </span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setShowAll((prev) => !prev)}
        className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-200"
      >
        {showAll ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            Tampilkan Ringkas
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            Lihat Semua ({MILESTONES.length} Milestone)
          </>
        )}
      </button>
    </section>
  );
}
