import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, profiles, wallets } from "@/db";
import {
  getSessionUser,
} from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { calculateProfileCompletion } from "@/lib/format";
import { getSystemSettings } from "@/lib/ledger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();

    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
    }

    const [wallet] = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, user.id))
      .limit(1);

    const completion = calculateProfileCompletion(user);
    const settings = await getSystemSettings();

    const res = NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        bankName: user.bankName,
        bankAccountNumber: user.bankAccountNumber,
        bankAccountHolder: user.bankAccountHolder,
        referralCode: user.referralCode,
        role: user.role,
        isOnline: user.isOnline,
        status: user.status,
        avatarColor: user.avatarColor,
        createdAt: user.createdAt,
        profileCompletion: completion.percentage,
      },
      wallet: wallet
        ? {
            availableBalance: wallet.availableBalance,
            lockedBalance: wallet.lockedBalance,
            totalEarned: wallet.totalEarned,
            totalWithdrawn: wallet.totalWithdrawn,
          }
        : {
            availableBalance: 0,
            lockedBalance: 0,
            totalEarned: 0,
            totalWithdrawn: 0,
          },
      settings,
    });

    return res;
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json(
      { authenticated: false, error: "Gagal memuat sesi pengguna." },
      { status: 500 }
    );
  }
}
