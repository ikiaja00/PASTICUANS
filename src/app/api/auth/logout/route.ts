import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, profiles } from "@/db";
import {
  getSessionUser,
  logActivity,
  SESSION_COOKIE_NAME,
  LOGGED_OUT_COOKIE_NAME,
} from "@/lib/auth";

export async function POST() {
  try {
    const user = await getSessionUser();
    if (user) {
      await db
        .update(profiles)
        .set({ isOnline: false, updatedAt: new Date() })
        .where(eq(profiles.id, user.id));

      await logActivity({
        actorId: user.id,
        actorRole: user.role,
        action: "USER_LOGOUT",
        entityType: "profile",
        entityId: user.id,
      });
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    res.cookies.set(LOGGED_OUT_COOKIE_NAME, "1", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });

    return res;
  } catch {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }
}
