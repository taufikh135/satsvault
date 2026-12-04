import {
  bigint,
  boolean,
  double,
  int,
  json,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";
import type {
  DisplayUnit,
  FiatCurrency,
  SupportedChainId,
} from "@/types";

export const walletsTable = mysqlTable("wallets", {
  id: varchar("id", { length: 64 }).primaryKey(),
  address: varchar("address", { length: 42 }).notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  chains: json("chains").$type<SupportedChainId[]>().notNull(),
  lastSyncedBtc: double("last_synced_btc"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const goalsTable = mysqlTable("goals", {
  id: varchar("id", { length: 32 }).primaryKey(),
  targetBtc: double("target_btc").notNull(),
  preferredFiat: varchar("preferred_fiat", { length: 8 })
    .$type<FiatCurrency>()
    .notNull(),
  displayUnit: varchar("display_unit", { length: 8 })
    .$type<DisplayUnit>()
    .notNull(),
  hideBalances: boolean("hide_balances").notNull().default(false),
  hfAlertThreshold: double("hf_alert_threshold").notNull().default(1.8),
  aavePrincipalUsd: double("aave_principal_usd"),
  aavePrincipals: json("aave_principals").$type<Record<string, number>>(),
  buyTargetIdr: double("buy_target_idr"),
  lastBuyAlertAt: bigint("last_buy_alert_at", { mode: "number" }),
});

export const bucketsTable = mysqlTable("buckets", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  targetAmount: double("target_amount").notNull(),
  targetCurrency: varchar("target_currency", { length: 8 })
    .$type<FiatCurrency | DisplayUnit>()
    .notNull(),
  allocatedBtc: double("allocated_btc").notNull().default(0),
  walletId: varchar("wallet_id", { length: 64 }),
  fundingMode: varchar("funding_mode", { length: 20 })
    .$type<"SPOT_SAVE" | "AAVE_BORROW">()
    .notNull(),
  status: varchar("status", { length: 20 })
    .$type<"ACTIVE" | "ACHIEVED" | "COMPLETED">()
    .notNull()
    .default("ACTIVE"),
  notes: text("notes"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const dcaEntriesTable = mysqlTable("dca_entries", {
  id: varchar("id", { length: 64 }).primaryKey(),
  date: varchar("date", { length: 16 }).notNull(),
  type: varchar("type", { length: 8 })
    .$type<"BUY" | "SELL">()
    .notNull()
    .default("BUY"),
  btcAmount: double("btc_amount").notNull(),
  fiatSpent: double("fiat_spent").notNull(),
  fiatCurrency: varchar("fiat_currency", { length: 8 })
    .$type<FiatCurrency>()
    .notNull(),
  pricePerBtc: double("price_per_btc").notNull(),
  walletId: varchar("wallet_id", { length: 64 }),
  bucketId: varchar("bucket_id", { length: 64 }),
  txHash: varchar("tx_hash", { length: 80 }),
  notes: text("notes"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});

export const dailySnapshotsTable = mysqlTable("daily_snapshots", {
  date: varchar("date", { length: 16 }).primaryKey(),
  timestamp: bigint("timestamp", { mode: "number" }).notNull(),
  grossBtc: double("gross_btc").notNull(),
  netEquityBtc: double("net_equity_btc").notNull(),
  spotBtc: double("spot_btc").notNull(),
  collateralBtc: double("collateral_btc").notNull(),
  debtUsd: double("debt_usd").notNull(),
  btcPriceUsd: double("btc_price_usd").notNull(),
  usdToIdr: double("usd_to_idr").notNull(),
});

export const pendingTopUpsTable = mysqlTable("pending_topups", {
  id: varchar("id", { length: 64 }).primaryKey(),
  walletId: varchar("wallet_id", { length: 64 }).notNull(),
  walletLabel: varchar("wallet_label", { length: 120 }).notNull(),
  bucketId: varchar("bucket_id", { length: 64 }),
  deltaBtc: double("delta_btc").notNull(),
  estimatedFiat: double("estimated_fiat").notNull(),
  fiatCurrency: varchar("fiat_currency", { length: 8 })
    .$type<FiatCurrency>()
    .notNull(),
  btcPriceUsd: double("btc_price_usd").notNull(),
  sourceType: varchar("source_type", { length: 24 })
    .$type<"TOPUP" | "BRIDGE" | "SELF_TRANSFER">()
    .default("TOPUP"),
  sourceLabel: varchar("source_label", { length: 120 }),
  txHash: varchar("tx_hash", { length: 80 }),
  chainId: int("chain_id").$type<SupportedChainId>(),
  detectedAt: bigint("detected_at", { mode: "number" }).notNull(),
});

export const pushSubscriptionsTable = mysqlTable("push_subscriptions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
});
