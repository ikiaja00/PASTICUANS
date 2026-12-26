import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, adminSettings } from "@/db";
import { requireAdmin, ApiAuthError, logActivity } from "@/lib/auth";
import { getSystemSettings } from "@/lib/ledger";

export async function PUT(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();

    const minWithdrawAmount = Math.max(10000, Math.round(Number(body.minWithdrawAmount || 100000)));
    const commissionLevel1Percent = Math.min(50, Math.max(0, Math.round(Number(body.commissionLevel1Percent ?? 10))));
    const commissionLevel2Percent = Math.min(30, Math.max(0, Math.round(Number(body.commissionLevel2Percent ?? 3))));
    const multiTierReferralEnabled = Boolean(body.multiTierReferralEnabled);
    const earningPerMessageIdr = Math.max(100, Math.round(Number(body.earningPerMessageIdr || 1500)));
    const maxDailyBlastPerAccount = Math.max(10, Math.round(Number(body.maxDailyBlastPerAccount || 250)));
    const whatsappApiMode =
      body.whatsappApiMode === "official_cloud_api" ? "official_cloud_api" : "demo";
    const platformAnnouncement = String(body.platformAnnouncement || "").trim();

    const updates: Array<{ key: string; value: string }> = [
      { key: "min_withdraw_amount", value: String(minWithdrawAmount) },
      { key: "commission_level_1_percent", value: String(commissionLevel1Percent) },
      { key: "commission_level_2_percent", value: String(commissionLevel2Percent) },
      {
        key: "multi_tier_referral_enabled",
        value: multiTierReferralEnabled ? "true" : "false",
      },
      { key: "earning_per_message_idr", value: String(earningPerMessageIdr) },
      {
        key: "max_daily_blast_per_account",
        value: String(maxDailyBlastPerAccount),
      },
      { key: "whatsapp_api_mode", value: whatsappApiMode },
      { key: "platform_announcement", value: platformAnnouncement },
    ];

    for (const item of updates) {
      const existing = await db
        .select({ id: adminSettings.id })
        .from(adminSettings)
        .where(eq(adminSettings.settingKey, item.key))
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(adminSettings)
          .set({
            settingValue: item.value,
            updatedById: admin.id,
            updatedAt: new Date(),
          })
          .where(eq(adminSettings.settingKey, item.key));
      } else {
        await db.insert(adminSettings).values({
          settingKey: item.key,
          settingValue: item.value,
          updatedById: admin.id,
        });
      }
    }

    await logActivity({
      actorId: admin.id,
      actorRole: "admin",
      action: "ADMIN_UPDATED_SETTINGS",
      entityType: "admin_settings",
      entityId: "global",
      metadata: {
        minWithdrawAmount,
        commissionLevel1Percent,
        commissionLevel2Percent,
        multiTierReferralEnabled,
        earningPerMessageIdr,
        maxDailyBlastPerAccount,
      },
    });

    const settings = await getSystemSettings();
    return NextResponse.json({ ok: true, settings });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("PUT /api/admin/settings error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan sistem." },
      { status: 500 }
    );
  }
}
