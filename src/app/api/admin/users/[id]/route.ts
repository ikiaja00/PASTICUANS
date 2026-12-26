import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, profiles } from "@/db";
import { requireAdmin, ApiAuthError, logActivity } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();

    if (id === admin.id && body.status === "suspended") {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun administrator sendiri." },
        { status: 400 }
      );
    }

    const [target] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, id))
      .limit(1);

    if (!target) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan." },
        { status: 404 }
      );
    }

    const nextStatus =
      body.status === "active" || body.status === "suspended"
        ? body.status
        : target.status;

    const nextRole =
      body.role === "admin" || body.role === "user" ? body.role : target.role;

    if (id === admin.id && nextRole !== "admin") {
      return NextResponse.json(
        { error: "Tidak dapat mencabut hak akses admin milik sendiri." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(profiles)
      .set({
        status: nextStatus,
        role: nextRole,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, id))
      .returning();

    await logActivity({
      actorId: admin.id,
      actorRole: "admin",
      action: "ADMIN_UPDATED_USER",
      entityType: "profile",
      entityId: id,
      metadata: { username: target.username, status: nextStatus, role: nextRole },
    });

    return NextResponse.json({
      ok: true,
      user: {
        id: updated.id,
        username: updated.username,
        status: updated.status,
        role: updated.role,
      },
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui pengguna." },
      { status: 500 }
    );
  }
}
