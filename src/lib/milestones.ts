export type MilestoneIconKey =
  | "sprout"
  | "flame"
  | "coins"
  | "sparkles"
  | "zap"
  | "gem"
  | "shield"
  | "compass"
  | "anchor"
  | "trending"
  | "medal"
  | "star"
  | "award"
  | "shieldCheck"
  | "trophy"
  | "rocket"
  | "crown"
  | "bitcoin";

export interface MilestoneItem {
  btc: number;
  title: string;
  subtitle: string;
  icon: MilestoneIconKey;
}

export const MILESTONES: MilestoneItem[] = [
  { btc: 0.0001, title: "10K Sats", subtitle: "First Sats", icon: "sprout" },
  { btc: 0.0005, title: "50K Sats", subtitle: "Warming Up", icon: "flame" },
  { btc: 0.001, title: "100K Sats", subtitle: "First Stack", icon: "coins" },
  { btc: 0.0025, title: "250K Sats", subtitle: "Quarter M", icon: "sparkles" },
  { btc: 0.005, title: "500K Sats", subtitle: "Half Million", icon: "zap" },
  { btc: 0.01, title: "1M Sats", subtitle: "Satoshillionaire", icon: "gem" },
  { btc: 0.021, title: "2.1M Sats", subtitle: "1 in 1B Club", icon: "shield" },
  { btc: 0.03, title: "3M Sats", subtitle: "Consistent", icon: "compass" },
  { btc: 0.05, title: "5M Sats", subtitle: "Steady Stacker", icon: "anchor" },
  { btc: 0.075, title: "7.5M Sats", subtitle: "Rising Stack", icon: "trending" },
  { btc: 0.1, title: "0.1 BTC", subtitle: "Deci-Bitcoiner", icon: "medal" },
  { btc: 0.15, title: "0.15 BTC", subtitle: "15M Sats", icon: "star" },
  { btc: 0.21, title: "0.21 BTC", subtitle: "1 in 100M Club", icon: "award" },
  { btc: 0.25, title: "0.25 BTC", subtitle: "Quarter Coiner", icon: "shieldCheck" },
  { btc: 0.5, title: "0.5 BTC", subtitle: "Half Coiner", icon: "trophy" },
  { btc: 0.75, title: "0.75 BTC", subtitle: "Three-Quarter", icon: "rocket" },
  { btc: 1.0, title: "1.0 BTC", subtitle: "Whole Coiner", icon: "crown" },
  { btc: 2.1, title: "2.1 BTC", subtitle: "1 in 10M Club", icon: "bitcoin" },
];

export function getMilestoneProgress(netEquityBtc: number) {
  const unlockedCount = MILESTONES.filter((m) => netEquityBtc >= m.btc).length;
  const nextMilestone =
    MILESTONES.find((m) => netEquityBtc < m.btc) ??
    MILESTONES[MILESTONES.length - 1];
  const prevTarget = unlockedCount > 0 ? MILESTONES[unlockedCount - 1].btc : 0;
  const span = nextMilestone.btc - prevTarget;
  const progressPct =
    netEquityBtc >= nextMilestone.btc
      ? 100
      : span > 0
        ? Math.max(0, Math.min(100, ((netEquityBtc - prevTarget) / span) * 100))
        : 0;

  return {
    unlockedCount,
    nextMilestone,
    prevTarget,
    progressPct,
    remainingBtc: Math.max(0, nextMilestone.btc - netEquityBtc),
  };
}
