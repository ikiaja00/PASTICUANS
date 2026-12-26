import { NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";
import {
  db,
  wallets,
  walletTransactions,
  withdrawalRequests,
} from "@/db";
import { requireUser, ApiAuthError } from "@/lib/auth";
import { maskBankAccount } from "@/lib/format";
import {
  getSystemSettings,
  submitWithdrawalRequest,
  LedgerError,
} from "@/lib/ledger";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await requireUser();
    const settings = await getSystemSettings();

    const [wallet] = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, user.id))
      .limit(1);

    const withdrawals = await db
      .select()
      .from(withdrawalRequests)
      .where(eq(withdrawalRequests.userId, user.id))
      .orderBy(desc(withdrawalRequests.createdAt));

    const ledgerTransactions = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, user.id))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(15);

    const availableBalance = wallet?.availableBalance ?? 0;
    const minWithdraw = settings.minWithdrawAmount;
    const progressPercent = Math.min(
      100,
      Math.round((availableBalance / minWithdraw) * 100)
    );
    const shortageAmount = Math.max(0, minWithdraw - availableBalance);

    const hasActivePending = withdrawals.some(
      (w) => w.status === "pending" || w.status === "processing"
    );

    return NextResponse.json({
      wallet: {
        availableBalance,
        lockedBalance: wallet?.lockedBalance ?? 0,
        totalEarned: wallet?.totalEarned ?? 0,
        totalWithdrawn: wallet?.totalWithdrawn ?? 0,
      },
      minWithdrawAmount: minWithdraw,
      progressPercent,
      shortageAmount,
      hasActivePending,
      savedBank: {
        bankName: user.bankName || "",
        bankAccountNumber: user.bankAccountNumber || "",
        bankAccountHolder: user.bankAccountHolder || "",
      },
      withdrawals: withdrawals.map((w) => ({
        id: w.id,
        amount: w.amount,
        bankName: w.bankName,
        maskedAccountNumber: maskBankAccount(w.bankAccountNumber),
        bankAccountHolder: w.bankAccountHolder,
        status: w.status, // "pending" | "processing" | "approved" | "rejected"
        adminNote: w.adminNote,
        createdAt: w.createdAt,
        processedAt: w.processedAt,
      })),
      ledgerTransactions,
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("GET /api/withdraw error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data penarikan dana." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();

    const amount = Number(body.amount);
    const bankName = String(body.bankName || "").trim();
    const bankAccountNumber = String(body.bankAccountNumber || "").replace(/\s+/g, "");
    const bankAccountHolder = String(body.bankAccountHolder || "").trim();

    if (!/^\d{6,25}$/.test(bankAccountNumber)) {
      return NextResponse.json(
        { error: "Nomor rekening harus berupa angka valid (6–25 digit)." },
        { status: 400 }
      );
    }

    if (bankAccountHolder.length < 3) {
      return NextResponse.json(
        { error: "Nama pemilik rekening minimal 3 karakter." },
        { status: 400 }
      );
    }

    const result = await submitWithdrawalRequest({
      userId: user.id,
      amount: Math.round(amount),
      bankName,
      bankAccountNumber,
      bankAccountHolder,
    });

    return NextResponse.json({
      ok: true,
      withdrawal: {
        ...result.withdrawal,
        maskedAccountNumber: maskBankAccount(result.withdrawal.bankAccountNumber),
      },
      availableBalance: result.availableBalance,
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof LedgerError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/withdraw error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses penarikan dana." },
      { status: 500 }
    );
  }
}
