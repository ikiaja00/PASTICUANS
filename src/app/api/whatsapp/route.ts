import { NextResponse } from "next/server";
import { eq, and, desc } from "drizzle-orm";
import { db, whatsappAccounts, whatsappMessages } from "@/db";
import { requireUser, ApiAuthError, logActivity } from "@/lib/auth";
import { getSystemSettings } from "@/lib/ledger";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("08")) {
    return `+62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return `+${digits}`;
  }
  return digits;
}

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const user = await requireUser();
    const settings = await getSystemSettings();

    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const statusFilter = (searchParams.get("status") || "all").toLowerCase();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = Math.min(20, Math.max(1, Number(searchParams.get("pageSize") || 5)));

    const allUserAccounts = await db
      .select()
      .from(whatsappAccounts)
      .where(eq(whatsappAccounts.userId, user.id))
      .orderBy(desc(whatsappAccounts.connectedAt));

    const activeCount = allUserAccounts.filter((a) => a.status === "active").length;
    const offlineCount = allUserAccounts.filter((a) => a.status !== "active").length;
    const totalCount = allUserAccounts.length;
    const totalMessages = allUserAccounts.reduce(
      (sum, a) => sum + (a.messagesSentCount || 0) + (a.messagesReceivedCount || 0),
      0
    );

    const filtered = allUserAccounts.filter((acc) => {
      const matchesStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "active"
          ? acc.status === "active"
          : acc.status !== "active";

      const matchesSearch = search
        ? acc.phoneNumber.toLowerCase().includes(search) ||
          acc.deviceName.toLowerCase().includes(search) ||
          acc.wabaId.toLowerCase().includes(search)
        : true;

      return matchesStatus && matchesSearch;
    });

    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * pageSize;
    const paginatedAccounts = filtered.slice(startIdx, startIdx + pageSize);

    const recentMessages = await db
      .select()
      .from(whatsappMessages)
      .where(eq(whatsappMessages.userId, user.id))
      .orderBy(desc(whatsappMessages.createdAt))
      .limit(10);

    return NextResponse.json({
      stats: {
        active: activeCount,
        offline: offlineCount,
        total: totalCount,
        messages: totalMessages,
      },
      accounts: paginatedAccounts,
      allActiveAccounts: allUserAccounts.filter((a) => a.status === "active"),
      pagination: {
        page: safePage,
        pageSize,
        totalFiltered,
        totalPages,
      },
      recentMessages,
      apiConfig: {
        mode: settings.whatsappApiMode,
        hasCloudToken: Boolean(process.env.WHATSAPP_CLOUD_API_TOKEN?.trim()),
        maxDailyBlastPerAccount: settings.maxDailyBlastPerAccount,
        earningPerMessageIdr: settings.earningPerMessageIdr,
      },
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("GET /api/whatsapp error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar akun WhatsApp." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const settings = await getSystemSettings();
    const body = await req.json();

    const rawPhone = String(body.phoneNumber || "").trim();
    const deviceName = String(body.deviceName || "").trim();
    const wabaId = String(body.wabaId || "").trim();
    const phoneNumberId = String(body.phoneNumberId || "").trim();
    const optInPolicyAccepted = Boolean(body.optInPolicyAccepted);

    if (!optInPolicyAccepted) {
      return NextResponse.json(
        {
          error:
            "Anda wajib menyetujui kebijakan penggunaan resmi WhatsApp Business Platform & aturan penerima opt-in.",
        },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizePhone(rawPhone);
    if (!/^\+\d{9,16}$/.test(normalizedPhone)) {
      return NextResponse.json(
        {
          error:
            "Format nomor WhatsApp tidak valid. Gunakan awalan 08xx atau +628xx (9–16 digit).",
        },
        { status: 400 }
      );
    }

    if (deviceName.length < 2 || deviceName.length > 100) {
      return NextResponse.json(
        { error: "Nama perangkat wajib diisi (2–100 karakter)." },
        { status: 400 }
      );
    }

    const existing = await db
      .select({ id: whatsappAccounts.id })
      .from(whatsappAccounts)
      .where(
        and(
          eq(whatsappAccounts.userId, user.id),
          eq(whatsappAccounts.phoneNumber, normalizedPhone)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Nomor WhatsApp ini sudah terhubung pada akun Anda." },
        { status: 409 }
      );
    }

    const mode = settings.whatsappApiMode;
    const generatedWaba =
      wabaId || `WABA-ID-${Math.floor(100000 + Math.random() * 900000)}`;
    const generatedPhoneId =
      phoneNumberId || `PN-${Math.floor(10000000 + Math.random() * 90000000)}`;

    const [created] = await db
      .insert(whatsappAccounts)
      .values({
        userId: user.id,
        phoneNumber: normalizedPhone,
        deviceName,
        status: "active",
        connectionMode: mode,
        wabaId: generatedWaba,
        phoneNumberId: generatedPhoneId,
        qualityRating: "GREEN",
        dailyLimit: settings.maxDailyBlastPerAccount,
        messagesSentCount: 0,
        messagesReceivedCount: 0,
        optInVerified: true,
        connectedAt: new Date(),
        lastSyncAt: new Date(),
      })
      .returning();

    await logActivity({
      actorId: user.id,
      actorRole: user.role,
      action: "WHATSAPP_CONNECTED",
      entityType: "whatsapp_account",
      entityId: created.id,
      metadata: { phoneNumber: normalizedPhone, deviceName, mode },
    });

    return NextResponse.json({ ok: true, account: created });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/whatsapp error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan akun WhatsApp." },
      { status: 500 }
    );
  }
}
