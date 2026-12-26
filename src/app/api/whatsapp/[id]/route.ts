import { NextResponse } from "next/server";
import { eq, and, desc } from "drizzle-orm";
import { db, whatsappAccounts, whatsappMessages } from "@/db";
import { requireUser, ApiAuthError, logActivity } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const [account] = await db
      .select()
      .from(whatsappAccounts)
      .where(and(eq(whatsappAccounts.id, id), eq(whatsappAccounts.userId, user.id)))
      .limit(1);

    if (!account) {
      return NextResponse.json(
        { error: "Akun WhatsApp tidak ditemukan." },
        { status: 404 }
      );
    }

    const messages = await db
      .select()
      .from(whatsappMessages)
      .where(
        and(
          eq(whatsappMessages.whatsappAccountId, id),
          eq(whatsappMessages.userId, user.id)
        )
      )
      .orderBy(desc(whatsappMessages.createdAt))
      .limit(15);

    return NextResponse.json({ account, messages });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat detail akun WhatsApp." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();

    const [existing] = await db
      .select()
      .from(whatsappAccounts)
      .where(and(eq(whatsappAccounts.id, id), eq(whatsappAccounts.userId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Akun WhatsApp tidak ditemukan." },
        { status: 404 }
      );
    }

    const nextStatus =
      body.status === "active" || body.status === "offline"
        ? body.status
        : existing.status;

    const nextDeviceName =
      typeof body.deviceName === "string" && body.deviceName.trim().length >= 2
        ? body.deviceName.trim()
        : existing.deviceName;

    const [updated] = await db
      .update(whatsappAccounts)
      .set({
        status: nextStatus,
        deviceName: nextDeviceName,
        lastSyncAt: new Date(),
      })
      .where(eq(whatsappAccounts.id, id))
      .returning();

    await logActivity({
      actorId: user.id,
      actorRole: user.role,
      action: "WHATSAPP_STATUS_UPDATED",
      entityType: "whatsapp_account",
      entityId: id,
      metadata: { status: nextStatus, deviceName: nextDeviceName },
    });

    return NextResponse.json({ ok: true, account: updated });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui status koneksi WhatsApp." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const [existing] = await db
      .select()
      .from(whatsappAccounts)
      .where(and(eq(whatsappAccounts.id, id), eq(whatsappAccounts.userId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Akun WhatsApp tidak ditemukan." },
        { status: 404 }
      );
    }

    await db.delete(whatsappAccounts).where(eq(whatsappAccounts.id, id));

    await logActivity({
      actorId: user.id,
      actorRole: user.role,
      action: "WHATSAPP_DELETED",
      entityType: "whatsapp_account",
      entityId: id,
      metadata: { phoneNumber: existing.phoneNumber },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal menghapus akun WhatsApp." },
      { status: 500 }
    );
  }
}
