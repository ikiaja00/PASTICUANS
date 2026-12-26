import { NextResponse } from "next/server";
import { eq, desc, inArray } from "drizzle-orm";
import {
  db,
  profiles,
  referrals,
  referralCommissions,
} from "@/db";
import { requireUser, ApiAuthError } from "@/lib/auth";
import { maskEmail } from "@/lib/format";
import { getSystemSettings } from "@/lib/ledger";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await requireUser();
    const settings = await getSystemSettings();

    const refRows = await db
      .select()
      .from(referrals)
      .where(eq(referrals.referrerId, user.id))
      .orderBy(desc(referrals.joinedAt));

    const commissions = await db
      .select()
      .from(referralCommissions)
      .where(eq(referralCommissions.referrerId, user.id))
      .orderBy(desc(referralCommissions.createdAt));

    const relatedUserIds = Array.from(
      new Set([
        ...refRows.map((r) => r.referredUserId),
        ...commissions.map((c) => c.sourceUserId),
      ])
    );

    const relatedProfiles =
      relatedUserIds.length > 0
        ? await db
            .select({
              id: profiles.id,
              username: profiles.username,
              fullName: profiles.fullName,
              email: profiles.email,
              status: profiles.status,
              avatarColor: profiles.avatarColor,
            })
            .from(profiles)
            .where(inArray(profiles.id, relatedUserIds))
        : [];

    const profileMap = new Map(relatedProfiles.map((p) => [p.id, p]));

    const commissionSumByUser = new Map<string, number>();
    let totalCommission = 0;
    for (const c of commissions) {
      totalCommission += c.commissionAmount || 0;
      commissionSumByUser.set(
        c.sourceUserId,
        (commissionSumByUser.get(c.sourceUserId) || 0) + (c.commissionAmount || 0)
      );
    }

    const joinedUsers = refRows.map((r) => {
      const p = profileMap.get(r.referredUserId);
      return {
        id: r.id,
        referredUserId: r.referredUserId,
        username: p?.username || "pengguna",
        fullName: p?.fullName || p?.username || "Pengguna",
        maskedEmail: maskEmail(p?.email || ""),
        avatarColor: p?.avatarColor || "#059669",
        tierLevel: r.tierLevel,
        status: p?.status === "suspended" ? "inactive" : r.status,
        joinedAt: r.joinedAt,
        totalCommissionContributed: commissionSumByUser.get(r.referredUserId) || 0,
      };
    });

    const commissionHistory = commissions.map((c) => {
      const p = profileMap.get(c.sourceUserId);
      return {
        id: c.id,
        sourceUsername: p?.username || "pengguna",
        tierLevel: c.tierLevel,
        commissionRatePercent: c.commissionRatePercent,
        baseTransactionAmount: c.baseTransactionAmount,
        commissionAmount: c.commissionAmount,
        description: c.description,
        status: c.status,
        createdAt: c.createdAt,
      };
    });

    const activeReferrals = joinedUsers.filter((u) => u.status === "active").length;
    const tier1Count = joinedUsers.filter((u) => u.tierLevel === 1).length;
    const tier2Count = joinedUsers.filter((u) => u.tierLevel === 2).length;

    return NextResponse.json({
      referralCode: user.referralCode,
      stats: {
        totalReferrals: joinedUsers.length,
        activeReferrals,
        totalCommission,
        tier1Count,
        tier2Count,
      },
      settings: {
        commissionLevel1Percent: settings.commissionLevel1Percent,
        commissionLevel2Percent: settings.commissionLevel2Percent,
        multiTierReferralEnabled: settings.multiTierReferralEnabled,
      },
      joinedUsers,
      commissionHistory,
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("GET /api/referrals error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data referral." },
      { status: 500 }
    );
  }
}
