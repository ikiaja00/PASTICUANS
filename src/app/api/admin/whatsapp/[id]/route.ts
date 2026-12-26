import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, whatsappAccounts } from "@/db";
import { requireAdmin, ApiAuthError, logActivity } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();

    const nextStatus =
      body.status === "active" || body.status === "offline"
        ? body.status
        : "offline";

    const [updated] = await db
      .update(whatsappAccounts)
      .set({ status: nextStatus, lastSyncAt: new Date() })
      .where(eq(whatsappAccounts.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Akun WhatsApp tidak ditemukan." },
        { status: 404 }
      );
    }

    await logActivity({
      actorId: admin.id,
      actorRole: "admin",
      action: "ADMIN_UPDATED_WHATSAPP",
      entityType: "whatsapp_account",
      entityId: id,
      metadata: { phoneNumber: updated.phoneNumber, status: nextStatus },
    });

    return NextResponse.json({ ok: true, account: updated });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui perangkat WhatsApp." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const [deleted] = await db
      .delete(whatsappAccounts)
      .where(eq(whatsappAccounts.id, id))
      .returning();

    if (!deleted) {
      return NextResponse.json(
        { error: "Akun WhatsApp tidak ditemukan." },
        { status: 404 }
      );
    }

    await logActivity({
      actorId: admin.id,
      actorRole: "admin",
      action: "ADMIN_DELETED_WHATSAPP",
      entityType: "whatsapp_account",
      entityId: id,
      metadata: { phoneNumber: deleted.phoneNumber },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal menghapus perangkat WhatsApp." },
      { status: 500 }
    );
  }
}
