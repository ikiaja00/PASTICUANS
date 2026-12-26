import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, whatsappAccounts } from "@/db";
import { requireAdmin, ApiAuthError, logActivity } from "@/lib/auth";

// Admin menerbitkan kode pairing, atau menyetujui/menolak permintaan,
// untuk alur pairing manual (tidak benar-benar terhubung ke WhatsApp asli).
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || "");

    const [target] = await db
      .select()
      .from(whatsappAccounts)
      .where(eq(whatsappAccounts.id, id))
      .limit(1);

    if (!target) {
      return NextResponse.json({ error: "Permintaan tidak ditemukan." }, { status: 404 });
    }

    if (action === "set_code") {
      const code = String(body.pairingCode || "").trim().toUpperCase().slice(0, 16);
      if (!/^[A-Z0-9]{4,16}$/.test(code)) {
        return NextResponse.json(
          { error: "Kode pairing harus 4-16 huruf/angka." },
          { status: 400 }
        );
      }
      await db
        .update(whatsappAccounts)
        .set({ pairingCode: code })
        .where(eq(whatsappAccounts.id, id));
      await logActivity({
        actorId: admin.id,
        actorRole: "admin",
        action: "ADMIN_SET_PAIRING_CODE",
        entityType: "whatsapp_account",
        entityId: id,
        metadata: { phoneNumber: target.phoneNumber },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "approve") {
      if (!target.pairingCode) {
        return NextResponse.json(
          { error: "Terbitkan kode pairing terlebih dahulu sebelum menyetujui." },
          { status: 400 }
        );
      }
      await db
        .update(whatsappAccounts)
        .set({ status: "active", approvedById: admin.id, lastSyncAt: new Date() })
        .where(eq(whatsappAccounts.id, id));
      await logActivity({
        actorId: admin.id,
        actorRole: "admin",
        action: "ADMIN_APPROVED_PAIRING",
        entityType: "whatsapp_account",
        entityId: id,
        metadata: { phoneNumber: target.phoneNumber },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "reject") {
      await db.delete(whatsappAccounts).where(eq(whatsappAccounts.id, id));
      await logActivity({
        actorId: admin.id,
        actorRole: "admin",
        action: "ADMIN_REJECTED_PAIRING",
        entityType: "whatsapp_account",
        entityId: id,
        metadata: { phoneNumber: target.phoneNumber },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Gagal memproses permintaan." }, { status: 500 });
  }
}
