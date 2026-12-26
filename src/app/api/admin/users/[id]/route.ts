import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, profiles, wallets, walletTransactions } from "@/db";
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

// Edit saldo tersedia member, selalu tercatat di buku besar
export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();
    const balance = body.balance;
    const note = String(body.note || "").trim().slice(0, 200);

    if (!Number.isInteger(balance) || balance < 0 || balance > 2_000_000_000) {
      return NextResponse.json({ error: "Saldo harus angka bulat 0 atau lebih." }, { status: 400 });
    }
    if (!note) {
      return NextResponse.json({ error: "Alasan perubahan wajib diisi." }, { status: 400 });
    }

    const found = await db.transaction(async (tx) => {
      const locked = await tx.execute(
        sql`SELECT id, available_balance FROM wallets WHERE user_id = ${id} FOR UPDATE`
      );
      if (locked.rows.length === 0) return false;
      const row = locked.rows[0] as { id: string; available_balance: number };
      const before = Number(row.available_balance);
      if (before === balance) return true;

      await tx
        .update(wallets)
        .set({ availableBalance: balance, updatedAt: new Date() })
        .where(eq(wallets.id, row.id));

      await tx.insert(walletTransactions).values({
        walletId: row.id,
        userId: id,
        type: "admin_adjustment",
        direction: balance > before ? "credit" : "debit",
        amount: Math.abs(balance - before),
        balanceBefore: before,
        balanceAfter: balance,
        referenceType: "admin",
        referenceId: admin.id,
        description: `Penyesuaian saldo oleh Admin: ${note}`,
      });
      return true;
    });

    if (!found) {
      return NextResponse.json({ error: "Dompet pengguna tidak ditemukan." }, { status: 404 });
    }

    await logActivity({
      actorId: admin.id,
      actorRole: "admin",
      action: "ADMIN_EDITED_BALANCE",
      entityType: "profile",
      entityId: id,
      metadata: { balance, note },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("PUT /api/admin/users error:", error);
    return NextResponse.json({ error: "Gagal mengubah saldo." }, { status: 500 });
  }
}
