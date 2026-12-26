"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  Building2,
  CreditCard,
  User,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  BookOpen,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/components/AuthContext";
import { formatDateTimeId, formatRupiah } from "@/lib/format";

interface WithdrawalItem {
  id: string;
  amount: number;
  bankName: string;
  maskedAccountNumber: string;
  bankAccountHolder: string;
  status: "pending" | "processing" | "approved" | "rejected";
  adminNote: string;
  createdAt: string;
}

interface LedgerItem {
  id: string;
  type: string;
  direction: "credit" | "debit";
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

const INDONESIAN_BANKS = [
  "BCA",
  "BRI",
  "Bank Mandiri",
  "BNI",
  "BSI (Bank Syariah Indonesia)",
  "CIMB Niaga",
  "SeaBank",
  "Bank Jago",
  "Permata Bank",
  "BTN",
  "DANA",
  "GoPay",
];

function StatusBadge({ status }: { status: WithdrawalItem["status"] }) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#B7E4D7] text-[#059669] text-[11px] font-bold">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Disetujui
      </span>
    );
  }
  if (status === "processing") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-bold">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        Diproses
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[11px] font-bold">
        <XCircle className="w-3.5 h-3.5" />
        Ditolak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold">
      <Clock className="w-3.5 h-3.5" />
      Pending
    </span>
  );
}

export default function WithdrawPage() {
  const [wallet, setWallet] = useState({
    availableBalance: 0,
    lockedBalance: 0,
    totalEarned: 0,
    totalWithdrawn: 0,
  });
  const [minWithdrawAmount, setMinWithdrawAmount] = useState(100000);
  const [progressPercent, setProgressPercent] = useState(0);
  const [shortageAmount, setShortageAmount] = useState(0);
  const [hasActivePending, setHasActivePending] = useState(false);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [ledger, setLedger] = useState<LedgerItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Request Withdraw Form State
  const [bankName, setBankName] = useState("BCA");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeHistoryTab, setActiveHistoryTab] = useState<
    "withdraw" | "ledger"
  >("withdraw");

  const router = useRouter();
  const { showToast } = useToast();
  const { refreshAuth } = useAuth();

  const loadWithdrawData = useCallback(async () => {
    try {
      const res = await fetch("/api/withdraw", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (res.ok) {
        setWallet(json.wallet);
        setMinWithdrawAmount(json.minWithdrawAmount);
        setProgressPercent(json.progressPercent);
        setShortageAmount(json.shortageAmount);
        setHasActivePending(json.hasActivePending);
        setWithdrawals(json.withdrawals || []);
        setLedger(json.ledgerTransactions || []);

        if (json.savedBank) {
          if (json.savedBank.bankName) setBankName(json.savedBank.bankName);
          if (json.savedBank.bankAccountNumber)
            setBankAccountNumber(json.savedBank.bankAccountNumber);
          if (json.savedBank.bankAccountHolder)
            setBankAccountHolder(json.savedBank.bankAccountHolder);
        }
      }
    } catch {
      showToast({
        type: "error",
        title: "Gagal Memuat Halaman Withdraw",
        description: "Silakan muat ulang halaman.",
      });
    } finally {
      setLoading(false);
    }
  }, [router, showToast]);

  useEffect(() => {
    loadWithdrawData();
  }, [loadWithdrawData]);

  const parsedAmount = Math.round(Number(amountInput || 0));

  const handlePreValidate = (e: React.FormEvent) => {
    e.preventDefault();

    if (hasActivePending) {
      showToast({
        type: "error",
        title: "Penarikan Ganda Dicegah",
        description:
          "Anda masih memiliki pengajuan withdraw berstatus Pending/Diproses.",
      });
      return;
    }

    if (!bankName.trim() || !bankAccountNumber.trim() || !bankAccountHolder.trim()) {
      showToast({
        type: "error",
        title: "Data Rekening Belum Lengkap",
        description: "Lengkapi nama bank, nomor rekening, dan nama pemilik rekening.",
      });
      return;
    }

    if (!/^\d{6,25}$/.test(bankAccountNumber.replace(/\s+/g, ""))) {
      showToast({
        type: "error",
        title: "Nomor Rekening Tidak Valid",
        description: "Masukkan 6 hingga 25 digit angka rekening bank.",
      });
      return;
    }

    if (parsedAmount < minWithdrawAmount) {
      showToast({
        type: "error",
        title: "Kurang dari Minimum Withdraw",
        description: `Minimum penarikan adalah ${formatRupiah(
          minWithdrawAmount
        )}.`,
      });
      return;
    }

    if (parsedAmount > wallet.availableBalance) {
      showToast({
        type: "error",
        title: "Saldo Tidak Mencukupi",
        description: `Saldo tersedia Anda saat ini ${formatRupiah(
          wallet.availableBalance
        )}.`,
      });
      return;
    }

    setConfirmOpen(true);
  };

  const handleConfirmWithdraw = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName,
          bankAccountNumber,
          bankAccountHolder,
          amount: parsedAmount,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setConfirmOpen(false);
        showToast({
          type: "error",
          title: "Pengajuan Withdraw Ditolak",
          description: json.error || "Terjadi kendala validasi.",
        });
        return;
      }

      setConfirmOpen(false);
      setAmountInput("");
      showToast({
        type: "success",
        title: "Request Withdraw Berhasil Dikirim!",
        description: `Nominal ${formatRupiah(
          parsedAmount
        )} ke ${bankName} sedang menunggu persetujuan Admin.`,
      });
      await Promise.all([loadWithdrawData(), refreshAuth()]);
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Tidak dapat menghubungi server.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const eligibleForWithdraw =
    wallet.availableBalance >= minWithdrawAmount && !hasActivePending;

  return (
    <AppShell
      title="Withdraw"
      subtitle="Tarik saldo penghasilan Anda ke rekening bank dengan pencatatan buku besar transparan"
    >
      {loading ? (
        <div className="space-y-5">
          <div className="h-44 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 h-80 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
            <div className="lg:col-span-7 h-80 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. SALDO CARD (Progress Menuju Minimum Withdraw) */}
          <section className="card-surface p-5 sm:p-7">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#B7E4D7] text-xs font-bold text-[#059669]">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>SALDO TERSEDIA</span>
                </div>
                <p className="mt-2.5 text-3xl sm:text-4xl font-extrabold text-[#172033] tracking-tight">
                  {formatRupiah(wallet.availableBalance)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                  <span>
                    Minimum Withdraw:{" "}
                    <strong className="text-[#172033]">
                      {formatRupiah(minWithdrawAmount)}
                    </strong>
                  </span>
                  {wallet.lockedBalance > 0 && (
                    <span>
                      • Ditahan Pending:{" "}
                      <strong className="text-amber-600">
                        {formatRupiah(wallet.lockedBalance)}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Bar Menuju Minimum Withdraw */}
              <div className="lg:col-span-7 p-4 sm:p-5 rounded-2xl bg-[#F4FBF8] border border-[#B7E4D7]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#172033]">
                    Progress Menuju Minimum Withdraw
                  </span>
                  <span className="text-sm font-extrabold text-[#059669]">
                    {progressPercent}%
                  </span>
                </div>

                <div className="w-full h-3.5 rounded-full bg-white border border-[#D1FAE5] overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#059669] transition-all duration-700 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="mt-2.5 flex items-start gap-2 text-xs">
                  {shortageAmount > 0 ? (
                    <>
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span className="text-amber-800 font-medium">
                        Kekurangan saldo:{" "}
                        <strong>{formatRupiah(shortageAmount)}</strong> lagi
                        untuk mencapai batas minimum penarikan{" "}
                        {formatRupiah(minWithdrawAmount)}.
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                      <span className="text-[#059669] font-semibold">
                        Saldo tersedia telah memenuhi syarat minimum penarikan (
                        {formatRupiah(minWithdrawAmount)}). Anda dapat mengajukan
                        penarikan sekarang.
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 2. REQUEST WITHDRAW CARD + RIWAYAT WITHDRAW & LEDGER */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Request Withdraw Form Card */}
            <div className="lg:col-span-5 card-surface p-5 sm:p-6 h-fit">
              <h2 className="text-base font-extrabold text-[#172033]">
                Request Withdraw
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Pastikan nama dan nomor rekening sesuai untuk mempercepat
                verifikasi
              </p>

              {hasActivePending && (
                <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
                  <strong>Pengajuan Sedang Diproses:</strong> Anda memiliki
                  transaksi withdraw aktif berstatus Pending/Diproses. Pengajuan
                  baru dikunci sementara guna mencegah penarikan ganda.
                </div>
              )}

              <form onSubmit={handlePreValidate} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Nama Bank
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                    >
                      {INDONESIAN_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Nomor Rekening
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={bankAccountNumber}
                      onChange={(e) =>
                        setBankAccountNumber(e.target.value.replace(/[^\d]/g, ""))
                      }
                      placeholder="Masukkan nomor rekening tujuan"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Nama Pemilik Rekening
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={bankAccountHolder}
                      onChange={(e) => setBankAccountHolder(e.target.value)}
                      placeholder="Sesuai buku tabungan / m-banking"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#172033]">
                      Nominal Penarikan (Rp)
                    </label>
                    <span className="text-[11px] text-[#64748B]">
                      Maks: {formatRupiah(wallet.availableBalance)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={minWithdrawAmount}
                    max={Math.max(minWithdrawAmount, wallet.availableBalance)}
                    step={1000}
                    required
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder={`Min. ${minWithdrawAmount.toLocaleString("id-ID")}`}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-sm font-extrabold text-[#172033] focus:outline-none focus:border-[#059669]"
                  />

                  {/* Quick Amount Pills */}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAmountInput(String(minWithdrawAmount))}
                      className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] text-[11px] font-bold transition-colors"
                    >
                      Min ({formatRupiah(minWithdrawAmount)})
                    </button>
                    {wallet.availableBalance >= 200000 && (
                      <button
                        type="button"
                        onClick={() => setAmountInput("200000")}
                        className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] text-[11px] font-bold transition-colors"
                      >
                        Rp 200.000
                      </button>
                    )}
                    {wallet.availableBalance >= minWithdrawAmount && (
                      <button
                        type="button"
                        onClick={() =>
                          setAmountInput(String(wallet.availableBalance))
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] text-[11px] font-bold transition-colors"
                      >
                        Tarik Semua
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!eligibleForWithdraw}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-bold shadow-xs transition-all active:scale-[0.98]"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Request Withdraw</span>
                </button>
              </form>
            </div>

            {/* Riwayat Withdraw & Buku Besar Transaksi */}
            <div className="lg:col-span-7 card-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#ECFDF5]">
                <div>
                  <h2 className="text-base font-extrabold text-[#172033]">
                    {activeHistoryTab === "withdraw"
                      ? "Riwayat Withdraw"
                      : "Buku Besar Saldo (Transaction Ledger)"}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {activeHistoryTab === "withdraw"
                      ? "Nomor rekening disamarkan demi keamanan privasi Anda"
                      : "Catatan audit mutasi saldo masuk & keluar secara kronologis"}
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-[#F8FCFA] p-1 border border-[#D1FAE5]">
                  <button
                    type="button"
                    onClick={() => setActiveHistoryTab("withdraw")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      activeHistoryTab === "withdraw"
                        ? "bg-[#059669] text-white"
                        : "text-[#64748B] hover:text-[#172033]"
                    }`}
                  >
                    Riwayat Withdraw ({withdrawals.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveHistoryTab("ledger")}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      activeHistoryTab === "ledger"
                        ? "bg-[#059669] text-white"
                        : "text-[#64748B] hover:text-[#172033]"
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Ledger</span>
                  </button>
                </div>
              </div>

              {activeHistoryTab === "withdraw" ? (
                withdrawals.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm font-bold text-[#172033]">
                      Belum Ada Riwayat Penarikan
                    </p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Seluruh pengajuan withdraw Anda akan tercatat lengkap di
                      sini.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {withdrawals.map((wd) => (
                      <div
                        key={wd.id}
                        className="p-4 rounded-2xl bg-[#F8FCFA] border border-[#D1FAE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-extrabold text-[#172033]">
                              {formatRupiah(wd.amount)}
                            </span>
                            <StatusBadge status={wd.status} />
                          </div>
                          <p className="text-xs font-semibold text-[#172033] mt-1">
                            {wd.bankName} •{" "}
                            <span className="font-mono">
                              {wd.maskedAccountNumber}
                            </span>{" "}
                            a.n. {wd.bankAccountHolder}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            {formatDateTimeId(wd.createdAt)}
                          </p>
                          {wd.adminNote && (
                            <p className="mt-1.5 text-[11px] text-[#64748B] bg-white px-2.5 py-1 rounded-lg border border-[#ECFDF5]">
                              Catatan: {wd.adminNote}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="mt-4 space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {ledger.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#172033] truncate">
                          {item.description}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {formatDateTimeId(item.createdAt)} • Saldo:{" "}
                          {formatRupiah(item.balanceBefore)} →{" "}
                          <strong>{formatRupiah(item.balanceAfter)}</strong>
                        </p>
                      </div>
                      <span
                        className={`text-xs font-extrabold shrink-0 ${
                          item.direction === "credit"
                            ? "text-[#059669]"
                            : "text-amber-600"
                        }`}
                      >
                        {item.direction === "credit" ? "+" : "-"}
                        {formatRupiah(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Konfirmasi Pengajuan Withdraw"
        description={`Anda akan menarik dana sebesar ${formatRupiah(
          parsedAmount
        )} ke rekening ${bankName} (${bankAccountNumber}) a.n. ${bankAccountHolder}. Saldo tersedia akan dikunci pada buku besar hingga diverifikasi Admin.`}
        confirmLabel="Ya, Ajukan Withdraw"
        loading={submitting}
        onConfirm={handleConfirmWithdraw}
        onClose={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
