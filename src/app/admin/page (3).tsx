"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  Users,
  Smartphone,
  Wallet,
  Clock,
  Settings,
  Activity,
  CheckCircle2,
  XCircle,
  Loader2,
  Share2,
  BookOpen,
  Lock,
  Save,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { formatDateTimeId, formatNumber, formatRupiah } from "@/lib/format";

type AdminTab =
  | "withdrawals"
  | "users"
  | "whatsapp"
  | "transactions"
  | "referrals"
  | "settings"
  | "logs";

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalWhatsappAccounts: number;
    activeWhatsappAccounts: number;
    totalCirculatingBalance: number;
    totalPaidWithdrawals: number;
    pendingWithdrawalsCount: number;
    totalReferrals: number;
  };
  users: Array<{
    id: string;
    username: string;
    email: string;
    fullName: string;
    role: string;
    status: string;
    availableBalance: number;
    totalEarned: number;
    whatsappCount: number;
    createdAt: string;
  }>;
  whatsappAccounts: Array<{
    id: string;
    ownerUsername: string;
    phoneNumber: string;
    deviceName: string;
    status: string;
    connectionMode: string;
    messagesSentCount: number;
    connectedAt: string;
    pairingCode: string;
  }>;
  withdrawals: Array<{
    id: string;
    username: string;
    amount: number;
    bankName: string;
    maskedAccountNumber: string;
    bankAccountHolder: string;
    status: "pending" | "processing" | "approved" | "rejected";
    adminNote: string;
    createdAt: string;
  }>;
  transactions: Array<{
    id: string;
    username: string;
    type: string;
    direction: "credit" | "debit";
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    description: string;
    createdAt: string;
  }>;
  referrals: Array<{
    id: string;
    referrerUsername: string;
    referredUsername: string;
    tierLevel: number;
    status: string;
    joinedAt: string;
  }>;
  commissions: Array<{
    id: string;
    referrerUsername: string;
    sourceUsername: string;
    tierLevel: number;
    commissionRatePercent: number;
    commissionAmount: number;
    createdAt: string;
  }>;
  activityLogs: Array<{
    id: string;
    actorUsername: string;
    actorRole: string;
    action: string;
    entityType: string;
    createdAt: string;
  }>;
  settings: {
    minWithdrawAmount: number;
    commissionLevel1Percent: number;
    commissionLevel2Percent: number;
    multiTierReferralEnabled: boolean;
    earningPerMessageIdr: number;
    maxDailyBlastPerAccount: number;
    whatsappApiMode: "official_cloud_api" | "demo";
    platformAnnouncement: string;
  };
}

export default function AdminPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("withdrawals");
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Settings Form State
  const [minWithdrawAmount, setMinWithdrawAmount] = useState(100000);
  const [commissionLevel1Percent, setCommissionLevel1Percent] = useState(10);
  const [commissionLevel2Percent, setCommissionLevel2Percent] = useState(3);
  const [multiTierReferralEnabled, setMultiTierReferralEnabled] =
    useState(true);
  const [earningPerMessageIdr, setEarningPerMessageIdr] = useState(1500);
  const [maxDailyBlastPerAccount, setMaxDailyBlastPerAccount] = useState(250);
  const [whatsappApiMode, setWhatsappApiMode] = useState<
    "official_cloud_api" | "demo"
  >("demo");
  const [platformAnnouncement, setPlatformAnnouncement] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const { showToast } = useToast();

  const loadAdminOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 403 || res.status === 401) {
        setForbidden(true);
        setData(null);
        return;
      }
      const json = await res.json();
      if (res.ok) {
        setForbidden(false);
        setData(json);
        if (json.settings) {
          setMinWithdrawAmount(json.settings.minWithdrawAmount);
          setCommissionLevel1Percent(json.settings.commissionLevel1Percent);
          setCommissionLevel2Percent(json.settings.commissionLevel2Percent);
          setMultiTierReferralEnabled(json.settings.multiTierReferralEnabled);
          setEarningPerMessageIdr(json.settings.earningPerMessageIdr);
          setMaxDailyBlastPerAccount(json.settings.maxDailyBlastPerAccount);
          setWhatsappApiMode(json.settings.whatsappApiMode);
          setPlatformAnnouncement(json.settings.platformAnnouncement);
        }
      }
    } catch {
      showToast({
        type: "error",
        title: "Gagal Memuat Panel Admin",
        description: "Periksa koneksi jaringan.",
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAdminOverview();
  }, [loadAdminOverview]);

  const handleWithdrawalAction = async (
    id: string,
    status: "processing" | "approved" | "rejected"
  ) => {
    setProcessingId(id);
    try {
      const res = await fetch(`/api/admin/withdrawals/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          adminNote:
            status === "approved"
              ? "Diverifikasi & dicairkan oleh Administrator."
              : status === "rejected"
              ? "Ditolak oleh Admin, saldo dikembalikan ke dompet pengguna."
              : "Sedang diproses tim keuangan.",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Memproses Withdraw",
          description: json.error,
        });
        return;
      }
      showToast({
        type: "success",
        title: "Status Withdraw Diperbarui!",
        description: `Transaksi berhasil diubah ke status ${status}.`,
      });
      loadAdminOverview();
    } finally {
      setProcessingId(null);
    }
  };

  const [editBalance, setEditBalance] = useState<{
    id: string;
    value: string;
    note: string;
  } | null>(null);
  const [savingBalance, setSavingBalance] = useState(false);

  const handleSaveBalance = async () => {
    if (!editBalance) return;
    setSavingBalance(true);
    try {
      const res = await fetch(`/api/admin/users/${editBalance.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          balance: editBalance.value === "" ? null : Number(editBalance.value),
          note: editBalance.note,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast({ type: "success", title: "Saldo Diperbarui" });
      setEditBalance(null);
      await loadAdminOverview();
    } catch (err) {
      showToast({
        type: "error",
        title: "Gagal Mengubah Saldo",
        description: err instanceof Error ? err.message : "Terjadi kesalahan.",
      });
    } finally {
      setSavingBalance(false);
    }
  };

  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "active" ? "suspended" : "active";
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Memperbarui Pengguna",
          description: json.error,
        });
        return;
      }
      showToast({
        type: "success",
        title: "Status Pengguna Diperbarui",
        description: `Akun @${json.user.username} kini ${nextStatus}.`,
      });
      loadAdminOverview();
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Server",
        description: "Gagal memperbarui pengguna.",
      });
    }
  };

  const handleAdminWhatsappStatus = async (waId: string, current: string) => {
    const next = current === "active" ? "offline" : "active";
    const res = await fetch(`/api/admin/whatsapp/${waId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      showToast({
        type: "success",
        title: "Perangkat Diperbarui",
        description: `Status koneksi disetel ke ${next}.`,
      });
      loadAdminOverview();
    }
  };

  const [pairingInputs, setPairingInputs] = useState<Record<string, string>>({});
  const [phoneIdInputs, setPhoneIdInputs] = useState<Record<string, string>>({});

  const handlePairingAction = async (
    waId: string,
    action: "set_code" | "approve" | "reject",
    pairingCode?: string,
    phoneNumberId?: string
  ) => {
    const res = await fetch(`/api/admin/whatsapp/${waId}/pairing`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, pairingCode, phoneNumberId }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast({
        type: "error",
        title: "Gagal Memproses Pairing",
        description: json.error || "Terjadi kesalahan.",
      });
      return;
    }
    showToast({
      type: "success",
      title:
        action === "set_code"
          ? "Kode Pairing Diterbitkan"
          : action === "approve"
          ? "Perangkat Disetujui"
          : "Permintaan Ditolak",
    });
    loadAdminOverview();
  };

  const handleAdminDeleteWhatsapp = async (waId: string) => {
    const res = await fetch(`/api/admin/whatsapp/${waId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast({
        type: "info",
        title: "Perangkat Dihapus",
        description: "Akun WhatsApp berhasil dihapus oleh Admin.",
      });
      loadAdminOverview();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          minWithdrawAmount,
          commissionLevel1Percent,
          commissionLevel2Percent,
          multiTierReferralEnabled,
          earningPerMessageIdr,
          maxDailyBlastPerAccount,
          whatsappApiMode,
          platformAnnouncement,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Menyimpan Pengaturan",
          description: json.error,
        });
        return;
      }
      showToast({
        type: "success",
        title: "Pengaturan Sistem Disimpan!",
        description:
          "Minimum withdraw, komisi referral, dan parameter sistem telah diperbarui.",
      });
      loadAdminOverview();
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <AppShell
      title="Admin Panel"
      subtitle="Pusat kendali seluruh pengguna, akun WhatsApp, buku besar transaksi, persetujuan withdraw, dan parameter sistem"
    >
      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse"
              />
            ))}
          </div>
          <div className="h-80 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
        </div>
      ) : forbidden ? (
        <div className="card-surface p-8 max-w-lg mx-auto text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-extrabold text-[#172033]">
            Akses Ditolak (Khusus Administrator)
          </h2>
          <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">
            Halaman ini dilindungi otorisasi backend. Akun member biasa tidak
            dapat mengakses data pengguna lain atau pengaturan sistem.
          </p>
        </div>
      ) : (
        data && (
          <div className="space-y-6">
            {/* 1. STATISTIK SELURUH PENGGUNA & PLATFORM */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              <div className="card-surface p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">
                    Total Pengguna
                  </span>
                  <Users className="w-4 h-4 text-[#059669]" />
                </div>
                <p className="text-2xl font-extrabold text-[#172033] mt-2">
                  {formatNumber(data.stats.totalUsers)}
                </p>
                <p className="text-[11px] text-[#059669] font-semibold mt-0.5">
                  {data.stats.activeUsers} akun aktif
                </p>
              </div>

              <div className="card-surface p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">
                    Akun WhatsApp
                  </span>
                  <Smartphone className="w-4 h-4 text-sky-600" />
                </div>
                <p className="text-2xl font-extrabold text-[#172033] mt-2">
                  {formatNumber(data.stats.totalWhatsappAccounts)}
                </p>
                <p className="text-[11px] text-sky-600 font-semibold mt-0.5">
                  {data.stats.activeWhatsappAccounts} terhubung online
                </p>
              </div>

              <div className="card-surface p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">
                    Antrean Withdraw
                  </span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-2xl font-extrabold text-[#172033] mt-2">
                  {formatNumber(data.stats.pendingWithdrawalsCount)}
                </p>
                <p className="text-[11px] text-amber-600 font-semibold mt-0.5">
                  Dicairkan: {formatRupiah(data.stats.totalPaidWithdrawals)}
                </p>
              </div>

              <div className="card-surface p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">
                    Saldo Beredar
                  </span>
                  <Wallet className="w-4 h-4 text-violet-600" />
                </div>
                <p className="text-xl font-extrabold text-[#172033] mt-2 truncate">
                  {formatRupiah(data.stats.totalCirculatingBalance)}
                </p>
                <p className="text-[11px] text-violet-600 font-semibold mt-0.5">
                  {data.stats.totalReferrals} relasi referral
                </p>
              </div>
            </section>

            {/* 2. NAVIGATION TABS FOR ALL ADMIN MODULES */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  {
                    id: "withdrawals",
                    label: `Persetujuan Withdraw (${data.stats.pendingWithdrawalsCount})`,
                    icon: Wallet,
                  },
                  { id: "users", label: "Pengguna", icon: Users },
                  { id: "whatsapp", label: "Akun WhatsApp", icon: Smartphone },
                  { id: "transactions", label: "Transaksi", icon: BookOpen },
                  { id: "referrals", label: "Referral", icon: Share2 },
                  { id: "settings", label: "Pengaturan", icon: Settings },
                  { id: "logs", label: "Aktivitas Admin", icon: Activity },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      active
                        ? "bg-[#059669] text-white shadow-xs"
                        : "bg-white text-[#64748B] hover:text-[#172033] border border-[#D1FAE5]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 3. TAB CONTENT */}
            <section className="card-surface p-5 sm:p-6">
              {/* TAB: PERSETUJUAN WITHDRAW */}
              {activeTab === "withdrawals" && (
                <div>
                  <h3 className="text-base font-extrabold text-[#172033] mb-1">
                    Manajemen & Persetujuan Withdraw
                  </h3>
                  <p className="text-xs text-[#64748B] mb-4">
                    Penolakan withdraw otomatis mengembalikan dana terkunci ke
                    saldo pengguna melalui transaction ledger.
                  </p>

                  <div className="space-y-3">
                    {data.withdrawals.map((wd) => (
                      <div
                        key={wd.id}
                        className="p-4 rounded-2xl bg-[#F8FCFA] border border-[#D1FAE5] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#172033]">
                              {formatRupiah(wd.amount)}
                            </span>
                            <span className="text-xs font-bold text-[#059669]">
                              @{wd.username}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                wd.status === "approved"
                                  ? "bg-[#ECFDF5] text-[#059669]"
                                  : wd.status === "rejected"
                                  ? "bg-rose-50 text-rose-600"
                                  : wd.status === "processing"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {wd.status === "approved"
                                ? "Disetujui"
                                : wd.status === "rejected"
                                ? "Ditolak"
                                : wd.status === "processing"
                                ? "Diproses"
                                : "Pending"}
                            </span>
                          </div>
                          <p className="text-xs text-[#172033] mt-1">
                            {wd.bankName} • {wd.maskedAccountNumber} a.n.{" "}
                            <strong>{wd.bankAccountHolder}</strong>
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            {formatDateTimeId(wd.createdAt)}
                          </p>
                        </div>

                        {(wd.status === "pending" ||
                          wd.status === "processing") && (
                          <div className="flex flex-wrap items-center gap-2">
                            {wd.status === "pending" && (
                              <button
                                type="button"
                                disabled={processingId === wd.id}
                                onClick={() =>
                                  handleWithdrawalAction(wd.id, "processing")
                                }
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold"
                              >
                                <Loader2 className="w-3.5 h-3.5" />
                                <span>Proses</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={processingId === wd.id}
                              onClick={() =>
                                handleWithdrawalAction(wd.id, "approved")
                              }
                              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Setujui</span>
                            </button>
                            <button
                              type="button"
                              disabled={processingId === wd.id}
                              onClick={() =>
                                handleWithdrawalAction(wd.id, "rejected")
                              }
                              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Tolak & Refund</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: MANAJEMEN PENGGUNA */}
              {activeTab === "users" && (
                <div>
                  <h3 className="text-base font-extrabold text-[#172033] mb-4">
                    Manajemen Seluruh Pengguna
                  </h3>
                  <div className="space-y-3">
                    {data.users.map((u) => (
                      <div
                        key={u.id}
                        className="p-4 rounded-2xl bg-[#F8FCFA] border border-[#D1FAE5] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#172033]">
                              @{u.username}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-bold uppercase">
                              {u.role}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                u.status === "active"
                                  ? "bg-[#ECFDF5] text-[#059669]"
                                  : "bg-rose-50 text-rose-600"
                              }`}
                            >
                              {u.status}
                            </span>
                          </div>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {u.email} • {u.whatsappCount} WA • Saldo:{" "}
                            <strong className="text-[#172033]">
                              {formatRupiah(u.availableBalance)}
                            </strong>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setEditBalance({
                              id: u.id,
                              value: String(u.availableBalance),
                              note: "",
                            })
                          }
                          className="px-3.5 py-2 rounded-xl text-xs font-bold border bg-white text-[#059669] border-[#B7E4D7] hover:bg-[#ECFDF5]"
                        >
                          Edit Saldo
                        </button>

                        {editBalance?.id === u.id && (
                          <div className="w-full sm:basis-full space-y-2">
                            <input
                              type="number"
                              min={0}
                              value={editBalance.value}
                              onChange={(e) =>
                                setEditBalance({ ...editBalance, value: e.target.value })
                              }
                              placeholder="Saldo baru (Rp)"
                              className="w-full px-3 py-2 rounded-xl border border-[#D1FAE5] text-sm"
                            />
                            <input
                              type="text"
                              value={editBalance.note}
                              onChange={(e) =>
                                setEditBalance({ ...editBalance, note: e.target.value })
                              }
                              placeholder="Alasan perubahan (wajib)"
                              className="w-full px-3 py-2 rounded-xl border border-[#D1FAE5] text-sm"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={savingBalance}
                                onClick={handleSaveBalance}
                                className="px-3.5 py-2 rounded-xl bg-[#059669] text-white text-xs font-bold disabled:opacity-60"
                              >
                                {savingBalance ? "Menyimpan..." : "Simpan"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditBalance(null)}
                                className="px-3.5 py-2 rounded-xl border text-xs font-bold"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}

                        {u.role !== "admin" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleUserStatus(u.id, u.status)
                            }
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                              u.status === "active"
                                ? "bg-white hover:bg-rose-50 text-rose-600 border-rose-200"
                                : "bg-[#059669] text-white border-transparent"
                            }`}
                          >
                            {u.status === "active"
                              ? "Nonaktifkan Akun"
                              : "Aktifkan Kembali"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: MANAJEMEN WHATSAPP */}
              {activeTab === "whatsapp" && (
                <div className="space-y-6">
                  {data.whatsappAccounts.filter((wa) => wa.status === "pending").length > 0 && (
                    <div>
                      <h3 className="text-base font-extrabold text-[#172033] mb-4">
                        Permintaan Pairing Menunggu
                      </h3>
                      <div className="space-y-3">
                        {data.whatsappAccounts
                          .filter((wa) => wa.status === "pending")
                          .map((wa) => (
                            <div
                              key={wa.id}
                              className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3"
                            >
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-extrabold text-[#172033]">
                                    {wa.phoneNumber}
                                  </span>
                                  <span className="text-xs font-bold text-[#059669]">
                                    @{wa.ownerUsername}
                                  </span>
                                </div>
                                <p className="text-xs text-[#64748B] mt-0.5">
                                  {wa.deviceName}
                                  {wa.pairingCode && (
                                    <>
                                      {" "}• Kode terbit:{" "}
                                      <strong className="text-amber-700 tracking-widest">
                                        {wa.pairingCode}
                                      </strong>
                                    </>
                                  )}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={pairingInputs[wa.id] ?? ""}
                                  onChange={(e) =>
                                    setPairingInputs((p) => ({
                                      ...p,
                                      [wa.id]: e.target.value.toUpperCase(),
                                    }))
                                  }
                                  placeholder="Kode pairing (4-16 karakter)"
                                  className="px-3 py-2 rounded-xl border border-amber-300 text-xs font-bold tracking-widest w-48"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePairingAction(
                                      wa.id,
                                      "set_code",
                                      pairingInputs[wa.id]
                                    )
                                  }
                                  className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-700 text-xs font-bold hover:bg-amber-100"
                                >
                                  Terbitkan Kode
                                </button>
                                <input
                                  type="text"
                                  value={phoneIdInputs[wa.id] ?? ""}
                                  onChange={(e) =>
                                    setPhoneIdInputs((p) => ({
                                      ...p,
                                      [wa.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Phone Number ID Meta (isi hanya jika nomor WABA resmi Anda)"
                                  className="px-3 py-2 rounded-xl border border-amber-300 text-xs w-72"
                                />
                                <button
                                  type="button"
                                  disabled={!wa.pairingCode}
                                  onClick={() =>
                                    handlePairingAction(
                                      wa.id,
                                      "approve",
                                      undefined,
                                      phoneIdInputs[wa.id]
                                    )
                                  }
                                  className="px-3 py-2 rounded-xl bg-[#059669] text-white text-xs font-bold disabled:opacity-50"
                                >
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePairingAction(wa.id, "reject")}
                                  className="px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50"
                                >
                                  Tolak
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  <h3 className="text-base font-extrabold text-[#172033] mb-4">
                    Manajemen Akun WhatsApp Lintas Pengguna
                  </h3>
                  <div className="space-y-3">
                    {data.whatsappAccounts
                      .filter((wa) => wa.status !== "pending")
                      .map((wa) => (
                      <div
                        key={wa.id}
                        className="p-4 rounded-2xl bg-[#F8FCFA] border border-[#D1FAE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#172033]">
                              {wa.phoneNumber}
                            </span>
                            <span className="text-xs font-bold text-[#059669]">
                              @{wa.ownerUsername}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                wa.status === "active"
                                  ? "bg-[#ECFDF5] text-[#059669]"
                                  : "bg-rose-50 text-rose-600"
                              }`}
                            >
                              {wa.status === "active" ? "Aktif" : "Offline"}
                            </span>
                          </div>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {wa.deviceName} • Terkirim: {wa.messagesSentCount}{" "}
                            pesan • Mode: {wa.connectionMode}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleAdminWhatsappStatus(wa.id, wa.status)
                            }
                            className="px-3 py-2 rounded-xl bg-white border border-[#D1FAE5] hover:bg-[#ECFDF5] text-xs font-bold text-[#172033]"
                          >
                            {wa.status === "active"
                              ? "Setel Offline"
                              : "Setel Aktif"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminDeleteWhatsapp(wa.id)}
                            className="p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50"
                            aria-label="Hapus perangkat"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: MONITORING TRANSAKSI */}
              {activeTab === "transactions" && (
                <div>
                  <h3 className="text-base font-extrabold text-[#172033] mb-4">
                    Monitoring Buku Besar Transaksi (Global Ledger)
                  </h3>
                  <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                    {data.transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#059669]">
                              @{tx.username}
                            </span>
                            <span className="text-xs font-semibold text-[#172033] truncate">
                              {tx.description}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            {formatDateTimeId(tx.createdAt)} • Saldo:{" "}
                            {formatRupiah(tx.balanceBefore)} →{" "}
                            {formatRupiah(tx.balanceAfter)}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-extrabold shrink-0 ${
                            tx.direction === "credit"
                              ? "text-[#059669]"
                              : "text-amber-600"
                          }`}
                        >
                          {tx.direction === "credit" ? "+" : "-"}
                          {formatRupiah(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: MANAJEMEN REFERRAL */}
              {activeTab === "referrals" && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-base font-extrabold text-[#172033] mb-3">
                      Jaringan Relasi Referral ({data.referrals.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {data.referrals.map((r) => (
                        <div
                          key={r.id}
                          className="p-3.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#059669]">
                              @{r.referrerUsername}
                            </span>{" "}
                            →{" "}
                            <span className="font-bold text-[#172033]">
                              @{r.referredUsername}
                            </span>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] font-bold">
                            Level {r.tierLevel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-[#172033] mb-3">
                      Distribusi Komisi Referral Terbaru
                    </h3>
                    <div className="space-y-2">
                      {data.commissions.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] flex items-center justify-between text-xs"
                        >
                          <span>
                            Penerima <strong>@{c.referrerUsername}</strong> dari
                            transaksi <strong>@{c.sourceUsername}</strong>{" "}
                            (Level {c.tierLevel} • {c.commissionRatePercent}%)
                          </span>
                          <span className="font-extrabold text-[#059669]">
                            +{formatRupiah(c.commissionAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: PENGATURAN MINIMUM WITHDRAW, KOMISI & SISTEM */}
              {activeTab === "settings" && (
                <form
                  onSubmit={handleSaveSettings}
                  className="max-w-2xl space-y-5"
                >
                  <div>
                    <h3 className="text-base font-extrabold text-[#172033]">
                      Pengaturan Minimum Withdraw, Komisi & Sistem
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Perubahan langsung berlaku secara real-time di seluruh
                      halaman member
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#172033] mb-1">
                        Minimum Withdraw (IDR)
                      </label>
                      <input
                        type="number"
                        min={10000}
                        step={5000}
                        value={minWithdrawAmount}
                        onChange={(e) =>
                          setMinWithdrawAmount(Number(e.target.value))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-bold text-[#172033]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#172033] mb-1">
                        Insentif per Pesan Opt-In (IDR)
                      </label>
                      <input
                        type="number"
                        min={100}
                        step={100}
                        value={earningPerMessageIdr}
                        onChange={(e) =>
                          setEarningPerMessageIdr(Number(e.target.value))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-bold text-[#172033]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#172033] mb-1">
                        Komisi Referral Level 1 (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={commissionLevel1Percent}
                        onChange={(e) =>
                          setCommissionLevel1Percent(Number(e.target.value))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-bold text-[#172033]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#172033] mb-1">
                        Komisi Referral Level 2 (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={commissionLevel2Percent}
                        onChange={(e) =>
                          setCommissionLevel2Percent(Number(e.target.value))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-bold text-[#172033]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#172033] mb-1">
                        Batas Pengiriman Harian / Akun
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={10000}
                        value={maxDailyBlastPerAccount}
                        onChange={(e) =>
                          setMaxDailyBlastPerAccount(Number(e.target.value))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-bold text-[#172033]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#172033] mb-1">
                        Mode Integrasi WhatsApp API
                      </label>
                      <select
                        value={whatsappApiMode}
                        onChange={(e) =>
                          setWhatsappApiMode(
                            e.target.value as "official_cloud_api" | "demo"
                          )
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-bold text-[#172033]"
                      >
                        <option value="demo">Mode Demo Resmi</option>
                        <option value="official_cloud_api">
                          WhatsApp Cloud API Resmi
                        </option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#ECFDF5]/60 border border-[#B7E4D7] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={multiTierReferralEnabled}
                      onChange={(e) =>
                        setMultiTierReferralEnabled(e.target.checked)
                      }
                      className="accent-[#059669]"
                    />
                    <span className="text-xs font-bold text-[#172033]">
                      Aktifkan Sistem Komisi Referral Bertingkat (Level 1 &
                      Level 2)
                    </span>
                  </label>

                  <div>
                    <label className="block text-xs font-bold text-[#172033] mb-1">
                      Pengumuman Sistem
                    </label>
                    <textarea
                      rows={2}
                      value={platformAnnouncement}
                      onChange={(e) => setPlatformAnnouncement(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs text-[#172033]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {savingSettings
                        ? "Menyimpan..."
                        : "Simpan Pengaturan Sistem"}
                    </span>
                  </button>
                </form>
              )}

              {/* TAB: RIWAYAT AKTIVITAS ADMIN */}
              {activeTab === "logs" && (
                <div>
                  <h3 className="text-base font-extrabold text-[#172033] mb-4">
                    Riwayat Aktivitas Sistem & Administrator
                  </h3>
                  <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                    {data.activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] font-bold mr-2">
                            {log.action}
                          </span>
                          <span className="font-semibold text-[#172033]">
                            oleh @{log.actorUsername} ({log.actorRole})
                          </span>
                        </div>
                        <span className="text-[11px] text-[#64748B]">
                          {formatDateTimeId(log.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )
      )}
    </AppShell>
  );
}
