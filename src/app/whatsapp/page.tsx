"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  AlertTriangle,
  Smartphone,
  Wifi,
  WifiOff,
  MessageSquare,
  Search,
  Eye,
  Trash2,
  RefreshCw,
  Send,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X,
  Info,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/components/AuthContext";
import {
  formatDateId,
  formatDateTimeId,
  formatNumber,
  formatRupiah,
} from "@/lib/format";

interface WhatsAppAccountItem {
  id: string;
  phoneNumber: string;
  deviceName: string;
  status: "active" | "offline";
  connectionMode: string;
  wabaId: string;
  phoneNumberId: string;
  qualityRating: string;
  dailyLimit: number;
  messagesSentCount: number;
  messagesReceivedCount: number;
  optInVerified: boolean;
  connectedAt: string;
  lastSyncAt: string;
}

interface WhatsAppMessageItem {
  id: string;
  recipientPhone: string;
  recipientName: string;
  templateName: string;
  messageContent: string;
  status: string;
  isDemo: boolean;
  rewardAmount: number;
  createdAt: string;
}

export default function WhatsAppPage() {
  const [stats, setStats] = useState({
    active: 0,
    offline: 0,
    total: 0,
    messages: 0,
  });
  const [accounts, setAccounts] = useState<WhatsAppAccountItem[]>([]);
  const [allActiveAccounts, setAllActiveAccounts] = useState<
    WhatsAppAccountItem[]
  >([]);
  const [apiConfig, setApiConfig] = useState({
    mode: "demo",
    hasCloudToken: false,
    maxDailyBlastPerAccount: 250,
    earningPerMessageIdr: 1500,
  });

  // Search, Filter & Pagination state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "offline">(
    "all"
  );
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 5,
    totalFiltered: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);

  // Add WhatsApp Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [newDeviceName, setNewDeviceName] = useState("");
  const [newWabaId, setNewWabaId] = useState("");
  const [policyAccepted, setPolicyAccepted] = useState(true);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Detail Modal
  const [detailAccount, setDetailAccount] =
    useState<WhatsAppAccountItem | null>(null);
  const [detailMessages, setDetailMessages] = useState<WhatsAppMessageItem[]>(
    []
  );
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<WhatsAppAccountItem | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  // Official Opt-In Blast Modal
  const [blastModalOpen, setBlastModalOpen] = useState(false);
  const [selectedBlastAccountId, setSelectedBlastAccountId] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState(
    "notifikasi_pesanan_resmi"
  );
  const [recipientsText, setRecipientsText] = useState(
    "+6281298801122, Budi Pelanggan\n+6281377609911, Sari Opt-In"
  );
  const [blastOptInConfirmed, setBlastOptInConfirmed] = useState(false);
  const [submittingBlast, setSubmittingBlast] = useState(false);

  const router = useRouter();
  const { showToast } = useToast();
  const { refreshAuth } = useAuth();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchWhatsApp = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search: debouncedSearch,
        status: statusFilter,
        page: String(page),
        pageSize: "5",
      });
      const res = await fetch(`/api/whatsapp?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (res.ok) {
        setStats(json.stats);
        setAccounts(json.accounts);
        setAllActiveAccounts(json.allActiveAccounts || []);
        setPagination(json.pagination);
        setApiConfig(json.apiConfig);
        if (
          !selectedBlastAccountId &&
          json.allActiveAccounts &&
          json.allActiveAccounts.length > 0
        ) {
          setSelectedBlastAccountId(json.allActiveAccounts[0].id);
        }
      }
    } catch {
      showToast({
        type: "error",
        title: "Gagal Memuat Data WhatsApp",
        description: "Silakan muat ulang halaman.",
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, router, selectedBlastAccountId, showToast, statusFilter]);

  useEffect(() => {
    fetchWhatsApp();
  }, [fetchWhatsApp]);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAdd(true);
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: newPhone,
          deviceName: newDeviceName,
          wabaId: newWabaId,
          optInPolicyAccepted: policyAccepted,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Menambahkan Akun",
          description: json.error || "Periksa kembali input Anda.",
        });
        return;
      }

      setAddModalOpen(false);
      setNewPhone("");
      setNewDeviceName("");
      setNewWabaId("");
      showToast({
        type: "success",
        title: "WhatsApp Berhasil Terhubung!",
        description: `Perangkat ${json.account.deviceName} (${json.account.phoneNumber}) telah aktif.`,
      });
      fetchWhatsApp();
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Tidak dapat menghubungi server.",
      });
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleToggleStatus = async (acc: WhatsAppAccountItem) => {
    const nextStatus = acc.status === "active" ? "offline" : "active";
    try {
      const res = await fetch(`/api/whatsapp/${acc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Mengubah Status",
          description: json.error,
        });
        return;
      }
      showToast({
        type: "success",
        title:
          nextStatus === "active"
            ? "Perangkat Kembali Aktif"
            : "Perangkat Disetel Offline",
        description: `${acc.deviceName} kini berstatus ${
          nextStatus === "active" ? "Aktif" : "Offline"
        }.`,
      });
      fetchWhatsApp();
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Gagal memperbarui status koneksi.",
      });
    }
  };

  const handleOpenDetail = async (acc: WhatsAppAccountItem) => {
    setDetailAccount(acc);
    setDetailMessages([]);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/whatsapp/${acc.id}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok) {
        setDetailAccount(json.account);
        setDetailMessages(json.messages || []);
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/whatsapp/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Menghapus",
          description: json.error,
        });
        return;
      }
      showToast({
        type: "info",
        title: "Akun WhatsApp Dihapus",
        description: `Nomor ${deleteTarget.phoneNumber} telah dilepas dari akun Anda.`,
      });
      setDeleteTarget(null);
      fetchWhatsApp();
    } finally {
      setDeleting(false);
    }
  };

  const handleSendOfficialBlast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blastOptInConfirmed) {
      showToast({
        type: "error",
        title: "Persetujuan Opt-In Diperlukan",
        description:
          "Centang pernyataan konfirmasi bahwa penerima telah memberikan persetujuan opt-in.",
      });
      return;
    }

    const lines = recipientsText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const parsedRecipients = lines.map((line) => {
      const [phonePart, ...nameParts] = line.split(",");
      return {
        phone: (phonePart || "").trim(),
        name: nameParts.join(",").trim() || "Pelanggan Opt-In",
      };
    });

    setSubmittingBlast(true);
    try {
      const res = await fetch("/api/whatsapp/blast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          whatsappAccountId: selectedBlastAccountId,
          templateName: selectedTemplate,
          optInConfirmed: blastOptInConfirmed,
          recipients: parsedRecipients,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Pengiriman Ditolak",
          description: json.error || "Periksa daftar nomor tujuan.",
        });
        return;
      }

      setBlastModalOpen(false);
      setBlastOptInConfirmed(false);
      showToast({
        type: "success",
        title: `${json.sentCount} Pesan Template Terkirim!`,
        description: `Insentif +${formatRupiah(
          json.totalRewardCredited
        )} tercatat ke saldo utama Anda.`,
      });
      await Promise.all([fetchWhatsApp(), refreshAuth()]);
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Gagal mengirim template WhatsApp.",
      });
    } finally {
      setSubmittingBlast(false);
    }
  };

  return (
    <AppShell
      title="WhatsApp"
      subtitle="Kelola WhatsApp Anda untuk menerima pesan"
      headerAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (allActiveAccounts.length > 0 && !selectedBlastAccountId) {
                setSelectedBlastAccountId(allActiveAccounts[0].id);
              }
              setBlastModalOpen(true);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] border border-[#B7E4D7] text-xs font-semibold transition-all active:scale-[0.98]"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Kirim Template Opt-In</span>
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-xs transition-all active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>+ Tambah WhatsApp</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* DEMO MODE / OFFICIAL API STATUS BANNER */}
        <div className="rounded-2xl bg-white border border-[#B7E4D7] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#172033]">
                  Integrasi Resmi WhatsApp Business Platform
                </span>
                {apiConfig.mode === "demo" ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                    MODE DEMO AKTIF (API Eksternal Belum Dikonfigurasi)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#B7E4D7] text-[#059669] text-[10px] font-bold">
                    CLOUD API RESMI AKTIF
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#64748B]">
                Batas harian: {apiConfig.maxDailyBlastPerAccount} pesan opt-in /
                akun • Insentif:{" "}
                {formatRupiah(apiConfig.earningPerMessageIdr)} / pesan valid
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBlastModalOpen(true)}
            className="sm:hidden w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECFDF5] text-[#059669] border border-[#B7E4D7] text-xs font-semibold"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Kirim Pesan Template Opt-In</span>
          </button>
        </div>

        {/* WARNING CARD: PERINGATAN PENTING */}
        <section className="rounded-2xl bg-amber-50/90 border border-amber-200 p-4 sm:p-5">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-extrabold text-amber-900 tracking-wide">
                PERINGATAN PENTING
              </h2>
              <ul className="mt-1.5 space-y-1 text-xs text-amber-800 leading-relaxed list-disc pl-4">
                <li>
                  Wajib menggunakan akun sesuai kebijakan resmi{" "}
                  <strong>WhatsApp Business Platform</strong>. Dilarang keras
                  mengirimkan spam, penipuan, atau konten terlarang.
                </li>
                <li>
                  Pengiriman pesan hanya diperbolehkan kepada penerima yang
                  telah memberikan{" "}
                  <strong>persetujuan eksplisit (opt-in)</strong> menggunakan
                  template resmi dan batas kuota pengiriman harian.
                </li>
                <li>
                  Platform ini{" "}
                  <strong>
                    tidak menyediakan fitur penghapusan pesan terkirim atau
                    manipulasi timer pesan
                  </strong>{" "}
                  demi kepatuhan penuh terhadap standar keamanan & privasi
                  WhatsApp.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 4 CARDS STATISTIK: Aktif, Offline, Total, Pesan */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <div className="card-surface p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] border border-[#B7E4D7] text-[#059669] flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Aktif</p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#172033]">
                {formatNumber(stats.active)}
              </p>
            </div>
          </div>

          <div className="card-surface p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <WifiOff className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Offline</p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#172033]">
                {formatNumber(stats.offline)}
              </p>
            </div>
          </div>

          <div className="card-surface p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Total</p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#172033]">
                {formatNumber(stats.total)}
              </p>
            </div>
          </div>

          <div className="card-surface p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Pesan</p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#172033]">
                {formatNumber(stats.messages)}
              </p>
            </div>
          </div>
        </section>

        {/* DAFTAR WHATSAPP + PENCARIAN + FILTER + PAGINATION */}
        <section className="card-surface p-4 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#ECFDF5]">
            <div>
              <h3 className="text-base font-bold text-[#172033]">
                Daftar Akun WhatsApp Terhubung
              </h3>
              <p className="text-xs text-[#64748B]">
                Kelola koneksi perangkat, pantau jumlah pesan, atau lihat detail
                WABA
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari nomor / perangkat..."
                  className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] text-xs text-[#172033] placeholder-[#64748B] focus:outline-none focus:border-[#059669]"
                />
              </div>

              {/* Filter Status */}
              <div className="inline-flex rounded-xl bg-[#F8FCFA] p-1 border border-[#D1FAE5]">
                {(
                  [
                    { key: "all", label: "Semua" },
                    { key: "active", label: "Aktif" },
                    { key: "offline", label: "Offline" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      statusFilter === tab.key
                        ? "bg-[#059669] text-white shadow-2xs"
                        : "text-[#64748B] hover:text-[#172033]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Account Cards / Responsive Table */}
          {loading ? (
            <div className="py-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-20 rounded-xl bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : accounts.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center mx-auto mb-3">
                <Smartphone className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#172033]">
                Tidak Ada Akun WhatsApp Ditemukan
              </p>
              <p className="text-xs text-[#64748B] mt-1 max-w-sm mx-auto">
                Tambahkan nomor WhatsApp baru atau ubah kata kunci pencarian dan
                filter status.
              </p>
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857]"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah WhatsApp Sekarang</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {accounts.map((acc) => {
                const isActive = acc.status === "active";
                const totalMsg =
                  (acc.messagesSentCount || 0) +
                  (acc.messagesReceivedCount || 0);
                return (
                  <div
                    key={acc.id}
                    className="p-4 rounded-2xl bg-[#FBFDFC] hover:bg-[#F3FBF7] border border-[#D1FAE5] transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? "bg-[#ECFDF5] border-[#B7E4D7] text-[#059669]"
                            : "bg-slate-100 border-slate-200 text-[#64748B]"
                        }`}
                      >
                        <Smartphone className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-extrabold text-[#172033]">
                            {acc.phoneNumber}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isActive
                                ? "bg-[#ECFDF5] text-[#059669] border border-[#B7E4D7]"
                                : "bg-rose-50 text-rose-600 border border-rose-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isActive ? "bg-[#10B981]" : "bg-rose-500"
                              }`}
                            />
                            {isActive ? "Aktif" : "Offline"}
                          </span>
                          {acc.connectionMode === "demo" && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#64748B] text-[10px] font-semibold">
                              Demo API
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-[#64748B] mt-0.5 truncate">
                          {acc.deviceName} • Terhubung{" "}
                          {formatDateId(acc.connectedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#ECFDF5]">
                      <div className="px-3 py-1.5 rounded-xl bg-white border border-[#D1FAE5] text-xs">
                        <span className="text-[#64748B]">Total Pesan: </span>
                        <strong className="text-[#172033]">
                          {formatNumber(totalMsg)}
                        </strong>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(acc)}
                          title={
                            isActive
                              ? "Setel perangkat ke Offline"
                              : "Aktifkan kembali koneksi"
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                            isActive
                              ? "bg-white hover:bg-amber-50 text-[#172033] hover:text-amber-700 border-[#D1FAE5]"
                              : "bg-[#059669] hover:bg-[#047857] text-white border-transparent"
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{isActive ? "Offline-kan" : "Hubungkan"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenDetail(acc)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#ECFDF5] text-[#059669] border border-[#B7E4D7] text-xs font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Detail</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(acc)}
                          className="p-2 rounded-xl bg-white hover:bg-red-50 text-[#64748B] hover:text-red-600 border border-[#D1FAE5] hover:border-red-200 transition-colors"
                          aria-label="Hapus akun WhatsApp"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Footer */}
          {pagination.totalFiltered > 0 && (
            <div className="mt-5 pt-4 border-t border-[#ECFDF5] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
              <span>
                Menampilkan halaman <strong>{pagination.page}</strong> dari{" "}
                <strong>{pagination.totalPages}</strong> (
                {pagination.totalFiltered} akun)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#D1FAE5] text-[#172033] font-semibold disabled:opacity-45 hover:bg-[#ECFDF5]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#D1FAE5] text-[#172033] font-semibold disabled:opacity-45 hover:bg-[#ECFDF5]"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* MODAL TAMBAH WHATSAPP */}
      {addModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#B7E4D7] shadow-xl p-6 animate-page-enter">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#172033]">
                Tambah Akun WhatsApp
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Hubungkan perangkat WhatsApp Business Anda. Apabila token Cloud
              API belum disetel di server, akun akan berjalan pada Mode Demo
              resmi.
            </p>

            <form onSubmit={handleAddAccount} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Nomor WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Contoh: 081288901234 atau +6281288901234"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-sm text-[#172033] focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Nama Perangkat / Label Bisnis
                </label>
                <input
                  type="text"
                  required
                  value={newDeviceName}
                  onChange={(e) => setNewDeviceName(e.target.value)}
                  placeholder="Contoh: Samsung S24 Admin Toko"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-sm text-[#172033] focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  ID WABA Resmi{" "}
                  <span className="font-normal text-[#64748B]">(Opsional)</span>
                </label>
                <input
                  type="text"
                  value={newWabaId}
                  onChange={(e) => setNewWabaId(e.target.value)}
                  placeholder="Otomatis dibuat pada Mode Demo jika kosong"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] text-sm text-[#172033] focus:outline-none focus:border-[#059669]"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#ECFDF5]/60 border border-[#B7E4D7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#059669]"
                />
                <span className="text-xs text-[#172033] leading-relaxed">
                  Saya menyetujui aturan WhatsApp Business Platform dan hanya
                  mengirimkan pesan kepada penerima opt-in.
                </span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#059669] hover:bg-[#047857] disabled:opacity-60"
                >
                  {submittingAdd ? "Menghubungkan..." : "Simpan & Hubungkan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL AKUN WHATSAPP */}
      {detailAccount && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-[#B7E4D7] shadow-xl p-6 max-h-[90vh] overflow-y-auto animate-page-enter">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#172033]">
                  Detail Perangkat WhatsApp
                </h3>
                <p className="text-xs text-[#64748B]">
                  {detailAccount.deviceName} ({detailAccount.phoneNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailAccount(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5]">
                <span className="text-[#64748B]">Status Koneksi</span>
                <p className="font-bold text-[#059669] mt-0.5 capitalize">
                  {detailAccount.status === "active" ? "Aktif" : "Offline"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5]">
                <span className="text-[#64748B]">Mode Integrasi</span>
                <p className="font-bold text-[#172033] mt-0.5">
                  {detailAccount.connectionMode === "demo"
                    ? "Mode Demo Resmi"
                    : "Cloud API Resmi"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5]">
                <span className="text-[#64748B]">WABA ID</span>
                <p className="font-bold text-[#172033] mt-0.5">
                  {detailAccount.wabaId}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5]">
                <span className="text-[#64748B]">Quality Rating & Kuota</span>
                <p className="font-bold text-[#059669] mt-0.5">
                  {detailAccount.qualityRating} • {detailAccount.dailyLimit}/hari
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5]">
                <span className="text-[#64748B]">Pesan Terkirim / Masuk</span>
                <p className="font-bold text-[#172033] mt-0.5">
                  {detailAccount.messagesSentCount} /{" "}
                  {detailAccount.messagesReceivedCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5]">
                <span className="text-[#64748B]">Sinkronisasi Terakhir</span>
                <p className="font-bold text-[#172033] mt-0.5">
                  {formatDateTimeId(detailAccount.lastSyncAt)}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Riwayat Pesan Terakhir
              </h4>
              {loadingDetail ? (
                <div className="h-20 rounded-xl bg-slate-100 animate-pulse" />
              ) : detailMessages.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4 text-center bg-[#F8FCFA] rounded-xl">
                  Belum ada pesan tercatat pada perangkat ini.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {detailMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-3 rounded-xl bg-[#F8FCFA] border border-[#ECFDF5] text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#172033]">
                          {msg.recipientName} ({msg.recipientPhone})
                        </span>
                        <span className="text-[10px] font-bold text-[#059669]">
                          +{formatRupiah(msg.rewardAmount)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        Template: {msg.templateName} •{" "}
                        {formatDateTimeId(msg.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL PENGIRIMAN PESAN MASSAL RESMI (OPT-IN TEMPLATE BLAST) */}
      {blastModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-[#B7E4D7] shadow-xl p-6 max-h-[92vh] overflow-y-auto animate-page-enter">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#172033]">
                  Pengiriman Template Resmi (Opt-In)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Sesuai kebijakan WhatsApp Business Platform & batas pengiriman
                  harian
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBlastModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {apiConfig.mode === "demo" && (
              <div className="mt-3 p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-start gap-2.5 text-xs text-sky-800">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
                <span>
                  <strong>Mode Demo Aktif:</strong> Token{" "}
                  <code>WHATSAPP_CLOUD_API_TOKEN</code> belum disetel pada
                  environment server. Pengiriman akan disimulasikan secara resmi
                  & dicatat nyata pada database.
                </span>
              </div>
            )}

            <form
              onSubmit={handleSendOfficialBlast}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Pilih Perangkat Pengirim (Aktif)
                </label>
                <select
                  required
                  value={selectedBlastAccountId}
                  onChange={(e) => setSelectedBlastAccountId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                >
                  {allActiveAccounts.length === 0 ? (
                    <option value="">
                      Tidak ada perangkat Aktif (aktifkan terlebih dahulu)
                    </option>
                  ) : (
                    allActiveAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.deviceName} ({acc.phoneNumber})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Template Resmi Disetujui
                </label>
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                >
                  <option value="notifikasi_pesanan_resmi">
                    notifikasi_pesanan_resmi (Utility)
                  </option>
                  <option value="konfirmasi_jadwal_layanan">
                    konfirmasi_jadwal_layanan (Utility)
                  </option>
                  <option value="update_member_optin">
                    update_member_optin (Opt-In Marketing)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Daftar Penerima Opt-In (Satu per baris:{" "}
                  <code>nomor, nama</code>)
                </label>
                <textarea
                  rows={4}
                  required
                  value={recipientsText}
                  onChange={(e) => setRecipientsText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs text-[#172033] focus:outline-none focus:border-[#059669]"
                />
                <p className="text-[11px] text-[#64748B] mt-1">
                  Maksimal 25 penerima per batch (batas harian{" "}
                  {apiConfig.maxDailyBlastPerAccount} pesan/akun).
                </p>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#ECFDF5]/70 border border-[#B7E4D7] cursor-pointer">
                <input
                  type="checkbox"
                  checked={blastOptInConfirmed}
                  onChange={(e) => setBlastOptInConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#059669]"
                />
                <span className="text-xs text-[#172033] leading-relaxed">
                  Saya menyatakan bahwa seluruh nomor tujuan di atas telah
                  memberikan <strong>persetujuan opt-in resmi</strong> untuk
                  menerima pesan dari bisnis kami.
                </span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBlastModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingBlast || allActiveAccounts.length === 0}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#059669] hover:bg-[#047857] disabled:opacity-55"
                >
                  {submittingBlast
                    ? "Mengirim..."
                    : "Kirim Template Terverifikasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Putuskan & Hapus Akun WhatsApp?"
        description={`Perangkat "${deleteTarget?.deviceName || ""}" (${
          deleteTarget?.phoneNumber || ""
        }) akan dihapus dari daftar akun terhubung Anda.`}
        confirmLabel="Ya, Hapus Akun"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
