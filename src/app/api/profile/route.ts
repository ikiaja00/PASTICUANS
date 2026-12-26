import { NextResponse } from "next/server";
import { eq, and, ne } from "drizzle-orm";
import { db, profiles } from "@/db";
import {
  requireUser,
  ApiAuthError,
  verifyPassword,
  hashPassword,
  logActivity,
} from "@/lib/auth";
import { calculateProfileCompletion } from "@/lib/format";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await requireUser();
    const completion = calculateProfileCompletion(user);

    return NextResponse.json({
      profile: {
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
        avatarColor: user.avatarColor,
        createdAt: user.createdAt,
      },
      completion,
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal memuat profil pengguna." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();

    // Enforce immutable username policy
    if (
      typeof body.username === "string" &&
      body.username.trim() !== "" &&
      body.username.trim() !== user.username
    ) {
      return NextResponse.json(
        { error: "Username bersifat permanen dan tidak dapat diubah." },
        { status: 400 }
      );
    }

    const email = String(body.email ?? user.email).trim().toLowerCase();
    const fullName = String(body.fullName ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const bankName = String(body.bankName ?? "").trim();
    const bankAccountNumber = String(body.bankAccountNumber ?? "")
      .replace(/\s+/g, "")
      .trim();
    const bankAccountHolder = String(body.bankAccountHolder ?? "").trim();

    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Format alamat email tidak valid." },
        { status: 400 }
      );
    }

    if (fullName && fullName.length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap minimal 2 karakter." },
        { status: 400 }
      );
    }

    if (phone && !/^[+\d][\d\s-]{7,18}$/.test(phone)) {
      return NextResponse.json(
        { error: "Nomor telepon harus terdiri dari 8–18 digit angka yang valid." },
        { status: 400 }
      );
    }

    if (bankAccountNumber && !/^\d{6,25}$/.test(bankAccountNumber)) {
      return NextResponse.json(
        { error: "Nomor rekening harus berupa 6–25 digit angka." },
        { status: 400 }
      );
    }

    // Check email uniqueness against other profiles
    const duplicateEmail = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(eq(profiles.email, email), ne(profiles.id, user.id)))
      .limit(1);

    if (duplicateEmail.length > 0) {
      return NextResponse.json(
        { error: "Alamat email tersebut sudah digunakan oleh akun lain." },
        { status: 409 }
      );
    }

    let nextPasswordHash = user.passwordHash;
    let passwordUpdated = false;

    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          {
            error:
              "Masukkan password saat ini untuk memverifikasi perubahan password.",
          },
          { status: 400 }
        );
      }
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        return NextResponse.json(
          { error: "Password saat ini tidak sesuai." },
          { status: 401 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Password baru minimal terdiri dari 6 karakter." },
          { status: 400 }
        );
      }
      nextPasswordHash = hashPassword(newPassword);
      passwordUpdated = true;
    }

    const [updated] = await db
      .update(profiles)
      .set({
        email,
        fullName,
        phone,
        bankName,
        bankAccountNumber,
        bankAccountHolder,
        passwordHash: nextPasswordHash,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, user.id))
      .returning();

    await logActivity({
      actorId: user.id,
      actorRole: user.role,
      action: passwordUpdated
        ? "PROFILE_AND_PASSWORD_UPDATED"
        : "PROFILE_UPDATED",
      entityType: "profile",
      entityId: user.id,
    });

    const completion = calculateProfileCompletion(updated);

    return NextResponse.json({
      ok: true,
      passwordUpdated,
      profile: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        bankName: updated.bankName,
        bankAccountNumber: updated.bankAccountNumber,
        bankAccountHolder: updated.bankAccountHolder,
        referralCode: updated.referralCode,
        role: updated.role,
      },
      completion,
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("PUT /api/profile error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan perubahan profil." },
      { status: 500 }
    );
  }
}
