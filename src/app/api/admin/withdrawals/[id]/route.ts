import { NextResponse } from "next/server";
import { requireAdmin, ApiAuthError } from "@/lib/auth";
import { adminProcessWithdrawal, LedgerError } from "@/lib/ledger";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();

    const nextStatus = String(body.status || "");
    const adminNote = String(body.adminNote || "");

    if (!["processing", "approved", "rejected"].includes(nextStatus)) {
      return NextResponse.json(
        { error: "Status pemrosesan withdraw tidak valid." },
        { status: 400 }
      );
    }

    const result = await adminProcessWithdrawal({
      adminId: admin.id,
      withdrawalId: id,
      nextStatus: nextStatus as "processing" | "approved" | "rejected",
      adminNote,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof LedgerError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/admin/withdrawals/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memproses status withdraw." },
      { status: 500 }
    );
  }
}
