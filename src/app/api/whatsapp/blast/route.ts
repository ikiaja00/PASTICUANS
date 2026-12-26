import { NextResponse } from "next/server";
import { eq, and, gte, count } from "drizzle-orm";
import { db, whatsappAccounts, whatsappMessages } from "@/db";
import { requireUser, ApiAuthError, logActivity } from "@/lib/auth";
import { getSystemSettings, recordVerifiedEarning } from "@/lib/ledger";

const OFFICIAL_TEMPLATES: Record<
  string,
  { label: string; buildMessage: (name: string) => string }
> = {
  notifikasi_pesanan_resmi: {
    label: "Notifikasi Status Pesanan (Utility)",
    buildMessage: (name) =>
      `Halo ${name}, status pesanan Anda telah diperbarui di sistem resmi kami. Terima kasih telah memberikan persetujuan notifikasi WhatsApp.`,
  },
  konfirmasi_jadwal_layanan: {
    label: "Konfirmasi Jadwal Layanan (Utility)",
    buildMessage: (name) =>
      `Halo ${name}, ini adalah pengingat jadwal layanan Anda sesuai pendaftaran opt-in resmi.`,
  },
  update_member_optin: {
    label: "Informasi Member Terdaftar (Opt-In Marketing)",
    buildMessage: (name) =>
      `Halo ${name}, info program member resmi terbaru telah tersedia. Balas STOP kapan saja untuk berhenti berlangganan.`,
  },
};

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const settings = await getSystemSettings();
    const body = await req.json();

    const whatsappAccountId = String(body.whatsappAccountId || "").trim();
    const templateName = String(body.templateName || "").trim();
    const optInConfirmed = Boolean(body.optInConfirmed);
    const rawRecipients = Array.isArray(body.recipients) ? body.recipients : [];

    if (!optInConfirmed) {
      return NextResponse.json(
        {
          error:
            "Pengiriman dibatalkan: Anda wajib mengonfirmasi bahwa seluruh penerima telah memberikan persetujuan (opt-in) resmi.",
        },
        { status: 400 }
      );
    }

    const template = OFFICIAL_TEMPLATES[templateName];
    if (!template) {
      return NextResponse.json(
        {
          error:
            "Template tidak valid. Gunakan hanya template resmi WhatsApp Business Platform yang telah disetujui.",
        },
        { status: 400 }
      );
    }

    if (rawRecipients.length === 0 || rawRecipients.length > 25) {
      return NextResponse.json(
        {
          error:
            "Masukkan antara 1 hingga 25 penerima opt-in per batch pengiriman.",
        },
        { status: 400 }
      );
    }

    const [account] = await db
      .select()
      .from(whatsappAccounts)
      .where(
        and(
          eq(whatsappAccounts.id, whatsappAccountId),
          eq(whatsappAccounts.userId, user.id)
        )
      )
      .limit(1);

    if (!account) {
      return NextResponse.json(
        { error: "Akun WhatsApp pengirim tidak ditemukan." },
        { status: 404 }
      );
    }

    if (account.status !== "active") {
      return NextResponse.json(
        {
          error:
            "Akun WhatsApp sedang Offline. Aktifkan koneksi perangkat terlebih dahulu sebelum mengirim template.",
        },
        { status: 400 }
      );
    }

    // Check daily rate limit for this WhatsApp account
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [{ value: sentToday }] = await db
      .select({ value: count() })
      .from(whatsappMessages)
      .where(
        and(
          eq(whatsappMessages.whatsappAccountId, account.id),
          gte(whatsappMessages.createdAt, startOfToday)
        )
      );

    const remainingQuota = Math.max(
      0,
      settings.maxDailyBlastPerAccount - Number(sentToday)
    );

    if (rawRecipients.length > remainingQuota) {
      return NextResponse.json(
        {
          error: `Batas pengiriman harian terlampaui. Sisa kuota hari ini untuk perangkat ini: ${remainingQuota} pesan.`,
        },
        { status: 429 }
      );
    }

    const validRecipients: Array<{ phone: string; name: string }> = [];
    for (const item of rawRecipients) {
      const phoneRaw = String(item?.phone || "").replace(/[^\d+]/g, "");
      const normalized = phoneRaw.startsWith("08")
        ? `+62${phoneRaw.slice(1)}`
        : phoneRaw.startsWith("62")
        ? `+${phoneRaw}`
        : phoneRaw;

      if (!/^\+\d{9,16}$/.test(normalized)) {
        return NextResponse.json(
          { error: `Nomor tujuan tidak valid: ${item?.phone || "(kosong)"}` },
          { status: 400 }
        );
      }
      validRecipients.push({
        phone: normalized,
        name: String(item?.name || "Pelanggan Opt-In").trim() || "Pelanggan Opt-In",
      });
    }

    const cloudToken = process.env.WHATSAPP_CLOUD_API_TOKEN?.trim();
    const isDemo = !(cloudToken && settings.whatsappApiMode === "official_cloud_api");
    // Mode demo tidak mengirim pesan asli, jadi tidak memberi saldo
    const rewardPerMsg = isDemo ? 0 : settings.earningPerMessageIdr;

    const insertedMessages = [];
    for (const rec of validRecipients) {
      const content = template.buildMessage(rec.name);

      // If official Cloud API token is configured on server, invoke Meta Graph API server-side
      let deliveryStatus = "delivered";
      if (!isDemo && account.phoneNumberId) {
        try {
          const graphRes = await fetch(
            `https://graph.facebook.com/v20.0/${encodeURIComponent(
              account.phoneNumberId
            )}/messages`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${cloudToken}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                messaging_product: "whatsapp",
                to: rec.phone.replace("+", ""),
                type: "template",
                template: {
                  name: templateName,
                  language: { code: "id" },
                },
              }),
            }
          );
          deliveryStatus = graphRes.ok ? "sent" : "failed";
        } catch {
          deliveryStatus = "failed";
        }
      }

      const [msgRow] = await db
        .insert(whatsappMessages)
        .values({
          userId: user.id,
          whatsappAccountId: account.id,
          recipientPhone: rec.phone,
          recipientName: rec.name,
          templateName,
          messageContent: content,
          direction: "outbound",
          optInConfirmed: true,
          isDemo,
          status: deliveryStatus,
          rewardAmount: deliveryStatus !== "failed" ? rewardPerMsg : 0,
        })
        .returning();

      insertedMessages.push(msgRow);
    }

    const successfulCount = insertedMessages.filter(
      (m) => m.status !== "failed"
    ).length;

    await db
      .update(whatsappAccounts)
      .set({
        messagesSentCount: (account.messagesSentCount || 0) + successfulCount,
        lastSyncAt: new Date(),
      })
      .where(eq(whatsappAccounts.id, account.id));

    let totalRewardCredited = 0;
    let newBalance = 0;
    if (successfulCount > 0 && rewardPerMsg > 0) {
      totalRewardCredited = successfulCount * rewardPerMsg;
      const ledgerRes = await recordVerifiedEarning({
        userId: user.id,
        amount: totalRewardCredited,
        messageCount: successfulCount,
        description: `Insentif ${successfulCount} Pesan Template Resmi (${templateName})${
          isDemo ? " [Mode Demo]" : ""
        }`,
        referenceType: "whatsapp_account",
        referenceId: account.id,
      });
      newBalance = ledgerRes.balanceAfter;
    }

    await logActivity({
      actorId: user.id,
      actorRole: user.role,
      action: "WHATSAPP_TEMPLATE_SENT",
      entityType: "whatsapp_account",
      entityId: account.id,
      metadata: {
        templateName,
        recipientCount: validRecipients.length,
        successfulCount,
        isDemo,
        totalRewardCredited,
      },
    });

    return NextResponse.json({
      ok: true,
      isDemo,
      sentCount: successfulCount,
      totalRewardCredited,
      newBalance,
      remainingQuota: Math.max(0, remainingQuota - validRecipients.length),
    });
  } catch (error) {
    if (error instanceof ApiAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/whatsapp/blast error:", error);
    return NextResponse.json(
      { error: "Gagal memproses pengiriman pesan template." },
      { status: 500 }
    );
  }
}
