import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import {
  db,
  profiles,
  wallets,
  walletTransactions,
  whatsappAccounts,
  withdrawalRequests,
  referrals,
  referralCommissions,
  activityLogs,
} from "@/db";
import { requireAdmin, ApiAuthError } from "@/lib/auth";
import { maskBankAccount } from "@/lib/format";
import { getSystemSettings } from "@/lib/ledger";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    await requireAdmin();

    const [
      allProfiles,
      allWallets,
      allWhatsapp,
      allWithdrawals,
      allTransactions,
      allReferrals,
      allCommissions,
      allLogs,
      settings,
    ] = await Promise.all([
      db.select().from(profiles).orderBy(desc(profiles.createdAt)),
      db.select().from(wallets),
      db.select().from(whatsappAccounts).orderBy(desc(whatsappAccounts.connectedAt)),
      db.select().from(withdrawalRequests).orderBy(desc(withdrawalRequests.createdAt)),
      db
        .select()
        .from(walletTransactions)
        .orderBy(desc(walletTransactions.createdAt))
        .limit(50),
      db.select().from(referrals).orderBy(desc(referrals.joinedAt)),
      db
        .select()
        .from(referralCommissions)
        .orderBy(desc(referralCommissions.createdAt))
        .limit(40),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(40),
      getSystemSettings(),
    ]);

    const userMap = new Map(allProfiles.map((u) => [u.id, u]));
    const walletMap = new Map(allWallets.map((w) => [w.userId, w]));

    const waCountByUser = new Map<string, number>();
    for (const wa of allWhatsapp) {
      waCountByUser.set(wa.userId, (waCountByUser.get(wa.userId) || 0) + 1);
    }

    const totalCirculatingBalance = allWallets.reduce(
      (sum, w) => sum + (w.availableBalance || 0),
      0
    );
    const totalPaidWithdrawals = allWithdrawals
      .filter((w) => w.status === "approved")
      .reduce((sum, w) => sum + (w.amount || 0), 0);
    const pendingWithdrawalsCount = allWithdrawals.filter(
      (w) => w.status === "pending" || w.status === "processing"
    ).length;

    return NextResponse.json({
      stats: {
        totalUsers: allProfiles.length,
        activeUsers: allProfiles.filter((u) => u.status === "active").length,
        totalWhatsappAccounts: allWhatsapp.length,
        activeWhatsappAccounts: allWhatsapp.filter((w) => w.status === "active")
          .length,
        totalCirculatingBalance,
        totalPaidWithdrawals,
        pendingWithdrawalsCount,
        totalReferrals: allReferrals.length,
      },
      users: allProfiles.map((u) => {
        const w = walletMap.get(u.id);
        return {
          id: u.id,
          username: u.username,
          email: u.email,
          fullName: u.fullName,
          phone: u.phone,
          role: u.role,
          status: u.status,
          isOnline: u.isOnline,
          referralCode: u.referralCode,
          availableBalance: w?.availableBalance ?? 0,
          totalEarned: w?.totalEarned ?? 0,
          whatsappCount: waCountByUser.get(u.id) || 0,
          createdAt: u.createdAt,
        };
      }),
      whatsappAccounts: allWhatsapp.map((wa) => ({
        ...wa,
        ownerUsername: userMap.get(wa.userId)?.username || "unknown",
      })),
      withdrawals: allWithdrawals.map((wd) => ({
        ...wd,
        username: userMap.get(wd.userId)?.username || "unknown",
        maskedAccountNumber: maskBankAccount(wd.bankAccountNumber),
      })),
      transactions: allTransactions.map((tx) => ({
        ...tx,
        username: userMap.get(tx.userId)?.username || "unknown",
      })),
      referrals: allReferrals.map((r) => ({
        ...r,
        referrerUsername: userMap.get(r.referrerId)?.username || "unknown",
        referredUsername: userMap.get(r.referredUserId)?.username || "unknown",
      })),
      commissions: allCommissions.map((c) => ({
        ...c,
        referrerUsername: userMap.get(c.referrerId)?.username || "unknown",
        sourceUsername: userMap.get(c.sourceUserId)?.username || "unknown",
      })),
      activityLogs: allLogs.map((l) => ({
        ...l,
        actorUsername: l.actorId
          ? userMap.get(l.actorId)?.username || "sistem"
          : "sistem",
      })),
      settings,
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data panel administrator." },
      { status: 500 }
    );
  }
}
