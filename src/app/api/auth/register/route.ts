import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { db, profiles, wallets, referrals, activityLogs } from "@/db";
import {
  hashPassword,
  signSessionToken,
  generateReferralCode,
  SESSION_COOKIE_NAME,
  LOGGED_OUT_COOKIE_NAME,
} from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();

    const username = String(body.username || "").trim().toLowerCase();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.fullName || "").trim();
    const phone = String(body.phone || "").trim();
    const referralCodeInput = String(body.referralCode || "").trim().toUpperCase();

    if (!/^[a-z0-9_]{3,32}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username harus 3–32 karakter dan hanya boleh menggunakan huruf kecil, angka, atau garis bawah (_).",
        },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Format alamat email tidak valid." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password minimal terdiri dari 6 karakter." },
        { status: 400 }
      );
    }

    const existing = await db
      .select({ id: profiles.id, username: profiles.username, email: profiles.email })
      .from(profiles)
      .where(or(eq(profiles.username, username), eq(profiles.email, email)))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        {
          error:
            existing[0].username === username
              ? "Username sudah digunakan, pilih username lain."
              : "Alamat email sudah terdaftar.",
        },
        { status: 409 }
      );
    }

    let referrer: { id: string; referredById: string | null } | null = null;
    if (referralCodeInput) {
      const [foundRef] = await db
        .select({ id: profiles.id, referredById: profiles.referredById })
        .from(profiles)
        .where(eq(profiles.referralCode, referralCodeInput))
        .limit(1);

      if (!foundRef) {
        return NextResponse.json(
          { error: "Kode referral tidak ditemukan. Periksa kembali atau kosongkan." },
          { status: 400 }
        );
      }
      referrer = foundRef;
    }

    const passwordHash = hashPassword(password);
    const newReferralCode = generateReferralCode(username);

    const createdUser = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(profiles)
        .values({
          username,
          email,
          passwordHash,
          fullName,
          phone,
          referralCode: newReferralCode,
          referredById: referrer ? referrer.id : null,
          role: "user",
          isOnline: true,
          status: "active",
          avatarColor: "#059669",
        })
        .returning();

      await tx.insert(wallets).values({
        userId: user.id,
        availableBalance: 0,
        lockedBalance: 0,
        totalEarned: 0,
        totalWithdrawn: 0,
      });

      if (referrer) {
        // Tier 1 referral
        await tx.insert(referrals).values({
          referrerId: referrer.id,
          referredUserId: user.id,
          tierLevel: 1,
          status: "active",
        });

        // Tier 2 referral (if upline exists)
        if (referrer.referredById) {
          await tx.insert(referrals).values({
            referrerId: referrer.referredById,
            referredUserId: user.id,
            tierLevel: 2,
            status: "active",
          });
        }
      }

      await tx.insert(activityLogs).values({
        actorId: user.id,
        actorRole: "user",
        action: "USER_REGISTERED",
        entityType: "profile",
        entityId: user.id,
        metadata: JSON.stringify({
          username,
          referredByCode: referralCodeInput || null,
        }),
      });

      return user;
    });

    const token = signSessionToken({
      userId: createdUser.id,
      username: createdUser.username,
      role: "user",
    });

    const res = NextResponse.json({
      ok: true,
      user: {
        id: createdUser.id,
        username: createdUser.username,
        email: createdUser.email,
        role: createdUser.role,
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    res.cookies.delete(LOGGED_OUT_COOKIE_NAME);

    return res;
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mendaftarkan akun." },
      { status: 500 }
    );
  }
}
