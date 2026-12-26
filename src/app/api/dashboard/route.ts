import { NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";
import {
  db,
  wallets,
  walletTransactions,
  whatsappAccounts,
  whatsappMessages,
  referrals,
} from "@/db";
import { requireUser, ApiAuthError } from "@/lib/auth";
import { calculateProfileCompletion } from "@/lib/format";
import { getSystemSettings } from "@/lib/ledger";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await requireUser();

    const [wallet] = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, user.id))
      .limit(1);

    const accounts = await db
      .select()
      .from(whatsappAccounts)
      .where(eq(whatsappAccounts.userId, user.id));

    const messages = await db
      .select()
      .from(whatsappMessages)
      .where(eq(whatsappMessages.userId, user.id))
      .orderBy(desc(whatsappMessages.createdAt));

    const userReferrals = await db
      .select()
      .from(referrals)
      .where(eq(referrals.referrerId, user.id));

    const recentTransactions = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, user.id))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(6);

    const activeAccounts = accounts.filter((a) => a.status === "active").length;
    const offlineAccounts = accounts.filter((a) => a.status !== "active").length;

    const summedSentFromAccounts = accounts.reduce(
      (acc, item) => acc + (item.messagesSentCount || 0),
      0
    );
    const totalBlast = Math.max(summedSentFromAccounts, messages.length);
    const failedMessages = messages.filter((m) => m.status === "failed").length;
    const successRate =
      totalBlast > 0
        ? Number((((totalBlast - failedMessages) / totalBlast) * 100).toFixed(1))
        : 100.0;

    // Build 12-day activity chart series from user's messages
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dayBuckets: Array<{
      key: string;
      label: string;
      messages: number;
      earning: number;
    }> = [];

    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
      }).format(d);
      dayBuckets.push({ key, label, messages: 0, earning: 0 });
    }

    const bucketMap = new Map(dayBuckets.map((b) => [b.key, b]));
    for (const msg of messages) {
      const key = new Date(msg.createdAt).toISOString().slice(0, 10);
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.messages += 1;
        bucket.earning += msg.rewardAmount || 0;
      }
    }

    const completion = calculateProfileCompletion(user);
    const settings = await getSystemSettings();

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        isOnline: user.isOnline,
        referralCode: user.referralCode,
        avatarColor: user.avatarColor,
        profileCompletion: completion.percentage,
      },
      stats: {
        activeAccounts,
        offlineAccounts,
        totalDevices: accounts.length,
        totalBlast,
        failedMessages,
        successRate,
        totalEarning: wallet?.totalEarned ?? 0,
      },
      wallet: {
        availableBalance: wallet?.availableBalance ?? 0,
        lockedBalance: wallet?.lockedBalance ?? 0,
        totalEarned: wallet?.totalEarned ?? 0,
        totalWithdrawn: wallet?.totalWithdrawn ?? 0,
      },
      quickLinks: {
        whatsappCount: accounts.length,
        activeWhatsappCount: activeAccounts,
        referralCount: userReferrals.length,
        referralCode: user.referralCode,
        profileCompletion: completion.percentage,
      },
      activitySeries: dayBuckets,
      recentTransactions,
      recentDevices: accounts.slice(0, 3),
      settings,
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data dashboard." },
      { status: 500 }
    );
  }
}
