import { eq, sql, and, inArray, asc } from "drizzle-orm";
import {
  db,
  wallets,
  walletTransactions,
  referrals,
  referralCommissions,
  withdrawalRequests,
  adminSettings,
  activityLogs,
} from "@/db";

export interface SystemSettings {
  minWithdrawAmount: number;
  commissionLevel1Percent: number;
  commissionLevel2Percent: number;
  multiTierReferralEnabled: boolean;
  earningPerMessageIdr: number;
  maxDailyBlastPerAccount: number;
  whatsappApiMode: "official_cloud_api" | "demo";
  platformAnnouncement: string;
}

export async function getSystemSettings(): Promise<SystemSettings> {
  const rows = await db.select().from(adminSettings);
  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(r.settingKey, r.settingValue);
  }

  const hasEnvToken = Boolean(process.env.WHATSAPP_CLOUD_API_TOKEN?.trim());
  const configuredMode = map.get("whatsapp_api_mode");

  return {
    minWithdrawAmount: Math.max(10000, Number(map.get("min_withdraw_amount") ?? 100000)),
    commissionLevel1Percent: Math.max(0, Number(map.get("commission_level_1_percent") ?? 10)),
    commissionLevel2Percent: Math.max(0, Number(map.get("commission_level_2_percent") ?? 3)),
    multiTierReferralEnabled: (map.get("multi_tier_referral_enabled") ?? "true") === "true",
    earningPerMessageIdr: Math.max(100, Number(map.get("earning_per_message_idr") ?? 1500)),
    maxDailyBlastPerAccount: Math.max(10, Number(map.get("max_daily_blast_per_account") ?? 250)),
    whatsappApiMode:
      hasEnvToken && configuredMode === "official_cloud_api"
        ? "official_cloud_api"
        : "demo",
    platformAnnouncement:
      map.get("platform_announcement") ??
      "Gunakan integrasi resmi WhatsApp Business Platform dan pastikan seluruh penerima pesan telah memberikan persetujuan (opt-in).",
  };
}

export class LedgerError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function recordVerifiedEarning(params: {
  userId: string;
  amount: number;
  description: string;
  referenceType?: string;
  referenceId?: string;
  triggerReferralCommission?: boolean;
}) {
  const { userId, amount, description, referenceType, referenceId } = params;
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new LedgerError("Nominal transaksi harus bilangan bulat positif.");
  }

  const settings = await getSystemSettings();

  return await db.transaction(async (tx) => {
    // Ensure wallet exists
    const existingWallet = await tx
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .limit(1);

    if (existingWallet.length === 0) {
      await tx.insert(wallets).values({
        userId,
        availableBalance: 0,
        lockedBalance: 0,
        totalEarned: 0,
        totalWithdrawn: 0,
      });
    }

    // Lock wallet row FOR UPDATE
    const lockedRes = await tx.execute(
      sql`SELECT id, available_balance, total_earned FROM wallets WHERE user_id = ${userId} FOR UPDATE`
    );
    const walletRow = lockedRes.rows[0] as {
      id: string;
      available_balance: number;
      total_earned: number;
    };

    const balanceBefore = Number(walletRow.available_balance);
    const balanceAfter = balanceBefore + amount;

    await tx
      .update(wallets)
      .set({
        availableBalance: balanceAfter,
        totalEarned: Number(walletRow.total_earned) + amount,
        updatedAt: new Date(),
      })
      .where(eq(wallets.id, walletRow.id));

    const [createdTx] = await tx
      .insert(walletTransactions)
      .values({
        walletId: walletRow.id,
        userId,
        type: "earning_whatsapp",
        direction: "credit",
        amount,
        balanceBefore,
        balanceAfter,
        referenceType: referenceType || "whatsapp_message",
        referenceId: referenceId || null,
        description,
        status: "completed",
      })
      .returning();

    // Multi-tier Referral Commission Calculation from REAL valid transaction
    const generatedCommissions: Array<{ referrerId: string; commissionAmount: number; tier: number }> = [];

    if (params.triggerReferralCommission !== false) {
      const activeReferrals = await tx
        .select()
        .from(referrals)
        .where(
          and(
            eq(referrals.referredUserId, userId),
            eq(referrals.status, "active")
          )
        )
        .orderBy(asc(referrals.tierLevel));

      for (const ref of activeReferrals) {
        if (ref.tierLevel === 2 && !settings.multiTierReferralEnabled) {
          continue;
        }
        const ratePercent =
          ref.tierLevel === 1
            ? settings.commissionLevel1Percent
            : ref.tierLevel === 2
            ? settings.commissionLevel2Percent
            : 0;

        if (ratePercent <= 0) continue;

        const commissionAmount = Math.floor((amount * ratePercent) / 100);
        if (commissionAmount <= 0) continue;

        // Ensure referrer wallet exists
        const refWalletCheck = await tx
          .select()
          .from(wallets)
          .where(eq(wallets.userId, ref.referrerId))
          .limit(1);

        if (refWalletCheck.length === 0) {
          await tx.insert(wallets).values({
            userId: ref.referrerId,
            availableBalance: 0,
            lockedBalance: 0,
            totalEarned: 0,
            totalWithdrawn: 0,
          });
        }

        const refLockedRes = await tx.execute(
          sql`SELECT id, available_balance, total_earned FROM wallets WHERE user_id = ${ref.referrerId} FOR UPDATE`
        );
        const refWallet = refLockedRes.rows[0] as {
          id: string;
          available_balance: number;
          total_earned: number;
        };

        const refBefore = Number(refWallet.available_balance);
        const refAfter = refBefore + commissionAmount;

        await tx
          .update(wallets)
          .set({
            availableBalance: refAfter,
            totalEarned: Number(refWallet.total_earned) + commissionAmount,
            updatedAt: new Date(),
          })
          .where(eq(wallets.id, refWallet.id));

        await tx.insert(walletTransactions).values({
          walletId: refWallet.id,
          userId: ref.referrerId,
          type: "referral_commission",
          direction: "credit",
          amount: commissionAmount,
          balanceBefore: refBefore,
          balanceAfter: refAfter,
          referenceType: "wallet_transaction",
          referenceId: createdTx.id,
          description: `Komisi Referral Level ${ref.tierLevel} (${ratePercent}%) dari aktivitas terverifikasi`,
          status: "completed",
        });

        await tx.insert(referralCommissions).values({
          referralId: ref.id,
          referrerId: ref.referrerId,
          sourceUserId: userId,
          sourceTransactionId: createdTx.id,
          tierLevel: ref.tierLevel,
          commissionRatePercent: ratePercent,
          baseTransactionAmount: amount,
          commissionAmount,
          description: `Komisi Level ${ref.tierLevel} (${ratePercent}%) atas transaksi ${description}`,
          status: "paid",
        });

        generatedCommissions.push({
          referrerId: ref.referrerId,
          commissionAmount,
          tier: ref.tierLevel,
        });
      }
    }

    return {
      transaction: createdTx,
      balanceAfter,
      generatedCommissions,
    };
  });
}

export async function submitWithdrawalRequest(params: {
  userId: string;
  amount: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
}) {
  const { userId, amount, bankName, bankAccountNumber, bankAccountHolder } = params;

  if (!bankName.trim() || !bankAccountNumber.trim() || !bankAccountHolder.trim()) {
    throw new LedgerError("Informasi rekening bank wajib diisi lengkap.");
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new LedgerError("Nominal penarikan tidak valid.");
  }

  const settings = await getSystemSettings();

  if (amount < settings.minWithdrawAmount) {
    throw new LedgerError(
      `Nominal penarikan kurang dari minimum withdraw (Rp ${settings.minWithdrawAmount.toLocaleString("id-ID")}).`
    );
  }

  return await db.transaction(async (tx) => {
    // Lock wallet row FOR UPDATE to strictly prevent double-withdrawal race conditions
    const lockedRes = await tx.execute(
      sql`SELECT id, available_balance, locked_balance FROM wallets WHERE user_id = ${userId} FOR UPDATE`
    );
    if (lockedRes.rows.length === 0) {
      throw new LedgerError("Dompet pengguna tidak ditemukan.", 404);
    }

    const walletRow = lockedRes.rows[0] as {
      id: string;
      available_balance: number;
      locked_balance: number;
    };

    // Check active pending/processing requests to prevent duplicate withdrawal submissions
    const activeRequests = await tx
      .select({ id: withdrawalRequests.id })
      .from(withdrawalRequests)
      .where(
        and(
          eq(withdrawalRequests.userId, userId),
          inArray(withdrawalRequests.status, ["pending", "processing"])
        )
      )
      .limit(1);

    if (activeRequests.length > 0) {
      throw new LedgerError(
        "Anda masih memiliki pengajuan penarikan yang sedang Pending/Diproses. Mohon tunggu hingga proses selesai untuk mencegah penarikan ganda."
      );
    }

    const available = Number(walletRow.available_balance);
    const locked = Number(walletRow.locked_balance);

    if (amount > available) {
      throw new LedgerError(
        `Saldo tersedia tidak mencukupi. Saldo Anda saat ini Rp ${available.toLocaleString("id-ID")}.`
      );
    }

    const balanceAfter = available - amount;

    const [withdrawal] = await tx
      .insert(withdrawalRequests)
      .values({
        userId,
        walletId: walletRow.id,
        amount,
        bankName: bankName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        bankAccountHolder: bankAccountHolder.trim(),
        status: "pending",
      })
      .returning();

    await tx
      .update(wallets)
      .set({
        availableBalance: balanceAfter,
        lockedBalance: locked + amount,
        updatedAt: new Date(),
      })
      .where(eq(wallets.id, walletRow.id));

    await tx.insert(walletTransactions).values({
      walletId: walletRow.id,
      userId,
      type: "withdrawal_hold",
      direction: "debit",
      amount,
      balanceBefore: available,
      balanceAfter,
      referenceType: "withdrawal_request",
      referenceId: withdrawal.id,
      description: `Pengajuan Withdraw ke ${bankName.trim()} (${bankAccountHolder.trim()})`,
      status: "completed",
    });

    await tx.insert(activityLogs).values({
      actorId: userId,
      actorRole: "user",
      action: "WITHDRAWAL_REQUESTED",
      entityType: "withdrawal_request",
      entityId: withdrawal.id,
      metadata: JSON.stringify({ amount, bankName: bankName.trim() }),
    });

    return {
      withdrawal,
      availableBalance: balanceAfter,
    };
  });
}

export async function adminProcessWithdrawal(params: {
  adminId: string;
  withdrawalId: string;
  nextStatus: "processing" | "approved" | "rejected";
  adminNote?: string;
}) {
  const { adminId, withdrawalId, nextStatus, adminNote = "" } = params;

  return await db.transaction(async (tx) => {
    const reqLock = await tx.execute(
      sql`SELECT id, user_id, wallet_id, amount, status, bank_name FROM withdrawal_requests WHERE id = ${withdrawalId} FOR UPDATE`
    );
    if (reqLock.rows.length === 0) {
      throw new LedgerError("Data penarikan tidak ditemukan.", 404);
    }

    const wd = reqLock.rows[0] as {
      id: string;
      user_id: string;
      wallet_id: string;
      amount: number;
      status: string;
      bank_name: string;
    };

    if (wd.status === "approved" || wd.status === "rejected") {
      throw new LedgerError(`Penarikan ini sudah berstatus final (${wd.status}).`);
    }

    const walletLock = await tx.execute(
      sql`SELECT id, available_balance, locked_balance, total_withdrawn FROM wallets WHERE id = ${wd.wallet_id} FOR UPDATE`
    );
    const walletRow = walletLock.rows[0] as {
      id: string;
      available_balance: number;
      locked_balance: number;
      total_withdrawn: number;
    };

    const amount = Number(wd.amount);
    const available = Number(walletRow.available_balance);
    const locked = Number(walletRow.locked_balance);
    const totalWithdrawn = Number(walletRow.total_withdrawn);

    if (nextStatus === "processing") {
      await tx
        .update(withdrawalRequests)
        .set({
          status: "processing",
          adminNote: adminNote.trim(),
          processedById: adminId,
          processedAt: new Date(),
        })
        .where(eq(withdrawalRequests.id, withdrawalId));
    } else if (nextStatus === "approved") {
      const nextLocked = Math.max(0, locked - amount);
      await tx
        .update(wallets)
        .set({
          lockedBalance: nextLocked,
          totalWithdrawn: totalWithdrawn + amount,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id));

      await tx
        .update(withdrawalRequests)
        .set({
          status: "approved",
          adminNote: adminNote.trim() || "Dana berhasil ditransfer ke rekening tujuan.",
          processedById: adminId,
          processedAt: new Date(),
        })
        .where(eq(withdrawalRequests.id, withdrawalId));

      await tx.insert(walletTransactions).values({
        walletId: walletRow.id,
        userId: wd.user_id,
        type: "withdrawal_approved",
        direction: "debit",
        amount: 0,
        balanceBefore: available,
        balanceAfter: available,
        referenceType: "withdrawal_request",
        referenceId: withdrawalId,
        description: `Withdraw Rp ${amount.toLocaleString("id-ID")} ke ${wd.bank_name} telah Disetujui & ditransfer`,
        status: "completed",
      });
    } else if (nextStatus === "rejected") {
      const nextLocked = Math.max(0, locked - amount);
      const nextAvailable = available + amount;

      await tx
        .update(wallets)
        .set({
          availableBalance: nextAvailable,
          lockedBalance: nextLocked,
          updatedAt: new Date(),
        })
        .where(eq(wallets.id, walletRow.id));

      await tx
        .update(withdrawalRequests)
        .set({
          status: "rejected",
          adminNote: adminNote.trim() || "Pengajuan ditolak, dana dikembalikan ke saldo utama.",
          processedById: adminId,
          processedAt: new Date(),
        })
        .where(eq(withdrawalRequests.id, withdrawalId));

      await tx.insert(walletTransactions).values({
        walletId: walletRow.id,
        userId: wd.user_id,
        type: "withdrawal_refund",
        direction: "credit",
        amount,
        balanceBefore: available,
        balanceAfter: nextAvailable,
        referenceType: "withdrawal_request",
        referenceId: withdrawalId,
        description: `Pengembalian dana Withdraw yang ditolak (${wd.bank_name})`,
        status: "completed",
      });
    }

    await tx.insert(activityLogs).values({
      actorId: adminId,
      actorRole: "admin",
      action: `WITHDRAWAL_${nextStatus.toUpperCase()}`,
      entityType: "withdrawal_request",
      entityId: withdrawalId,
      metadata: JSON.stringify({ amount, nextStatus, adminNote }),
    });

    return { ok: true, status: nextStatus };
  });
}
