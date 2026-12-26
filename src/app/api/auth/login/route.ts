import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { db, profiles } from "@/db";
import {
  verifyPassword,
  signSessionToken,
  logActivity,
  SESSION_COOKIE_NAME,
  LOGGED_OUT_COOKIE_NAME,
} from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "");

    let user = null;

    {
      if (!identifier || !password) {
        return NextResponse.json(
          { error: "Username/Email dan password wajib diisi." },
          { status: 400 }
        );
      }

      const [found] = await db
        .select()
        .from(profiles)
        .where(
          or(
            eq(profiles.username, identifier),
            eq(profiles.email, identifier.toLowerCase())
          )
        )
        .limit(1);

      if (!found || !verifyPassword(password, found.passwordHash)) {
        return NextResponse.json(
          { error: "Username/Email atau password salah." },
          { status: 401 }
        );
      }
      user = found;
    }

    if (!user) {
      return NextResponse.json(
        { error: "Akun pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    if (user.status === "suspended") {
      return NextResponse.json(
        { error: "Akun Anda sedang dinonaktifkan sementara oleh Administrator." },
        { status: 403 }
      );
    }

    await db
      .update(profiles)
      .set({ isOnline: true, updatedAt: new Date() })
      .where(eq(profiles.id, user.id));

    await logActivity({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN",
      entityType: "profile",
      entityId: user.id,
      metadata: { username: user.username },
    });

    const token = signSessionToken({
      userId: user.id,
      username: user.username,
      role: user.role as "user" | "admin",
    });

    const res = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60,
    });
    res.cookies.delete(LOGGED_OUT_COOKIE_NAME);

    return res;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server saat login." },
      { status: 500 }
    );
  }
}
