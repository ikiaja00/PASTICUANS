import { count } from "drizzle-orm";
import { db, profiles, wallets, adminSettings } from "@/db";
import { hashPassword } from "./auth";

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error("Seed error:", err);
  });
  return seedPromise;
}

async function runSeed() {
  const [{ value: existingUsers }] = await db
    .select({ value: count() })
    .from(profiles);

  if (Number(existingUsers) > 0) {
    return;
  }

  // 1. Seed Admin Settings
  const defaultSettings = [
    {
      settingKey: "min_withdraw_amount",
      settingValue: "100000",
      description: "Nominal minimum penarikan saldo (IDR)",
    },
    {
      settingKey: "commission_level_1_percent",
      settingValue: "10",
      description: "Persentase komisi referral langsung (Level 1)",
    },
    {
      settingKey: "commission_level_2_percent",
      settingValue: "3",
      description: "Persentase komisi referral bertingkat (Level 2)",
    },
    {
      settingKey: "multi_tier_referral_enabled",
      settingValue: "true",
      description: "Aktifkan komisi referral bertingkat (2 Level)",
    },
    {
      settingKey: "earning_per_message_idr",
      settingValue: "1500",
      description: "Insentif per pesan bisnis opt-in terkirim (IDR)",
    },
    {
      settingKey: "max_daily_blast_per_account",
      settingValue: "250",
      description: "Batas pengiriman pesan template opt-in per akun per hari",
    },
    {
      settingKey: "whatsapp_api_mode",
      settingValue: "demo",
      description: "Mode koneksi WhatsApp Business Platform (demo / official_cloud_api)",
    },
    {
      settingKey: "platform_announcement",
      settingValue:
        "Gunakan integrasi resmi WhatsApp Business Platform & daftar penerima yang telah memberikan persetujuan (opt-in).",
      description: "Pengumuman kepatuhan sistem",
    },
  ];

  await db.insert(adminSettings).values(defaultSettings).onConflictDoNothing();

  // 2. Akun admin pertama, password diambil dari environment variable
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("ADMIN_PASSWORD wajib diisi (minimal 12 karakter)");
  }

  await db.transaction(async (tx) => {
    const [admin] = await tx
      .insert(profiles)
      .values({
        username: "admin_cuanterus",
        email: "admin@cuanterus.id",
        passwordHash: hashPassword(password),
        fullName: "Administrator Cuanterus",
        referralCode: "ADMINWA",
        role: "admin",
      })
      .returning();
    await tx.insert(wallets).values({ userId: admin.id });
  });
}
