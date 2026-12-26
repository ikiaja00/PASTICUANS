import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
   AnyPgColumn,
} from "drizzle-orm/pg-core";

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: varchar("full_name", { length: 150 }).notNull().default(""),
  phone: varchar("phone", { length: 32 }).notNull().default(""),
  bankName: varchar("bank_name", { length: 80 }).notNull().default(""),
  bankAccountNumber: varchar("bank_account_number", { length: 64 }).notNull().default(""),
  bankAccountHolder: varchar("bank_account_holder", { length: 150 }).notNull().default(""),
  referralCode: varchar("referral_code", { length: 32 }).notNull().unique(),
  referredById: uuid("referred_by_id").references((): AnyPgColumn => profiles.id, {
    onDelete: "set null",
  }),
  role: varchar("role", { length: 20 }).notNull().default("user"), // "user" | "admin"
  isOnline: boolean("is_online").notNull().default(true),
  status: varchar("status", { length: 20 }).notNull().default("active"), // "active" | "suspended"
  avatarColor: varchar("avatar_color", { length: 24 }).notNull().default("#059669"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const whatsappAccounts = pgTable("whatsapp_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  phoneNumber: varchar("phone_number", { length: 32 }).notNull(),
  deviceName: varchar("device_name", { length: 120 }).notNull(),
  status: varchar("status", { length: 24 }).notNull().default("pending"), // "pending" | "active" | "offline"
  connectionMode: varchar("connection_mode", { length: 32 }).notNull().default("demo"), // "official_cloud_api" | "demo"
  wabaId: varchar("waba_id", { length: 80 }).notNull().default(""),
  phoneNumberId: varchar("phone_number_id", { length: 80 }).notNull().default(""),
  pairingCode: varchar("pairing_code", { length: 16 }).notNull().default(""),
  approvedById: uuid("approved_by_id").references(() => profiles.id, { onDelete: "set null" }),
  qualityRating: varchar("quality_rating", { length: 24 }).notNull().default("GREEN"),
  dailyLimit: integer("daily_limit").notNull().default(250),
  messagesSentCount: integer("messages_sent_count").notNull().default(0),
  messagesReceivedCount: integer("messages_received_count").notNull().default(0),
  optInVerified: boolean("opt_in_verified").notNull().default(true),
  connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const whatsappMessages = pgTable("whatsapp_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  whatsappAccountId: uuid("whatsapp_account_id")
    .notNull()
    .references(() => whatsappAccounts.id, { onDelete: "cascade" }),
  recipientPhone: varchar("recipient_phone", { length: 32 }).notNull(),
  recipientName: varchar("recipient_name", { length: 120 }).notNull().default(""),
  templateName: varchar("template_name", { length: 100 }).notNull(),
  messageContent: text("message_content").notNull(),
  direction: varchar("direction", { length: 16 }).notNull().default("outbound"), // "inbound" | "outbound"
  optInConfirmed: boolean("opt_in_confirmed").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(true),
  status: varchar("status", { length: 24 }).notNull().default("delivered"), // "sent" | "delivered" | "failed"
  rewardAmount: integer("reward_amount").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const wallets = pgTable("wallets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: "cascade" }),
  availableBalance: integer("available_balance").notNull().default(0),
  lockedBalance: integer("locked_balance").notNull().default(0),
  totalEarned: integer("total_earned").notNull().default(0),
  totalWithdrawn: integer("total_withdrawn").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const walletTransactions = pgTable("wallet_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  walletId: uuid("wallet_id")
    .notNull()
    .references(() => wallets.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 36 }).notNull(), // "earning_whatsapp" | "referral_commission" | "withdrawal_hold" | "withdrawal_approved" | "withdrawal_refund" | "admin_adjustment"
  direction: varchar("direction", { length: 12 }).notNull(), // "credit" | "debit"
  amount: integer("amount").notNull(),
  balanceBefore: integer("balance_before").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  referenceType: varchar("reference_type", { length: 40 }).notNull().default(""),
  referenceId: uuid("reference_id"),
  description: text("description").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("completed"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const referrals = pgTable("referrals", {
  id: uuid("id").primaryKey().defaultRandom(),
  referrerId: uuid("referrer_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  referredUserId: uuid("referred_user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  tierLevel: integer("tier_level").notNull().default(1), // 1 or 2
  status: varchar("status", { length: 24 }).notNull().default("active"), // "pending" | "active"
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
});

export const referralCommissions = pgTable("referral_commissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  referralId: uuid("referral_id")
    .notNull()
    .references(() => referrals.id, { onDelete: "cascade" }),
  referrerId: uuid("referrer_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  sourceUserId: uuid("source_user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  sourceTransactionId: uuid("source_transaction_id")
    .notNull()
    .references(() => walletTransactions.id, { onDelete: "cascade" }),
  tierLevel: integer("tier_level").notNull().default(1),
  commissionRatePercent: integer("commission_rate_percent").notNull(),
  baseTransactionAmount: integer("base_transaction_amount").notNull(),
  commissionAmount: integer("commission_amount").notNull(),
  description: text("description").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("paid"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const withdrawalRequests = pgTable("withdrawal_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  walletId: uuid("wallet_id")
    .notNull()
    .references(() => wallets.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  bankName: varchar("bank_name", { length: 80 }).notNull(),
  bankAccountNumber: varchar("bank_account_number", { length: 64 }).notNull(),
  bankAccountHolder: varchar("bank_account_holder", { length: 150 }).notNull(),
  status: varchar("status", { length: 24 }).notNull().default("pending"), // "pending" | "processing" | "approved" | "rejected"
  adminNote: text("admin_note").notNull().default(""),
  processedById: uuid("processed_by_id").references(() => profiles.id, {
    onDelete: "set null",
  }),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminSettings = pgTable("admin_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  settingKey: varchar("setting_key", { length: 80 }).notNull().unique(),
  settingValue: text("setting_value").notNull(),
  description: text("description").notNull().default(""),
  updatedById: uuid("updated_by_id").references(() => profiles.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => profiles.id, {
    onDelete: "set null",
  }),
  actorRole: varchar("actor_role", { length: 24 }).notNull().default("user"),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 50 }).notNull(),
  entityId: varchar("entity_id", { length: 80 }).notNull().default(""),
  metadata: text("metadata").notNull().default("{}"),
  ipAddress: varchar("ip_address", { length: 64 }).notNull().default("127.0.0.1"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
