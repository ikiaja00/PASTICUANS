"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  UserCheck,
  Coins,
  Copy,
  Check,
  Share2,
  Layers,
  Award,
  ArrowUpRight,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import {
  formatDateId,
  formatDateTimeId,
  formatNumber,
  formatRupiah,
} from "@/lib/format";

interface JoinedReferralUser {
  id: string;
  username: string;
  fullName: string;
  maskedEmail: string;
  avatarColor: string;
  tierLevel: number;
  status: string;
  joinedAt: string;
  totalCommissionContributed: number;
}

interface CommissionItem {
  id: string;
  sourceUsername: string;
  tierLevel: number;
  commissionRatePercent: number;
  baseTransactionAmount: number;
  commissionAmount: number;
  description: string;
  status: string;
  createdAt: string;
}

export default function ReferralPage() {
  const [referralCode, setReferralCode] = useState("");
  const [origin, setOrigin] = useState("");
  const [stats, setStats] = useState({
    totalReferrals: 0,
    activeReferrals: 0,
    totalCommission: 0,
    tier1Count: 0,
    tier2Count: 0,
  });
  const [settings, setSettings] = useState({
    commissionLevel1Percent: 10,
    commissionLevel2Percent: 3,
    multiTierReferralEnabled: true,
  });
  const [joinedUsers, setJoinedUsers] = useState<JoinedReferralUser[]>([]);
  const [commissionHistory, setCommissionHistory] = useState<CommissionItem[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);

  const router = useRouter();
  const { showToast } = useToast();

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const loadReferrals = useCallback(async () => {
    try {
      const res = await fetch("/api/referrals", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (res.ok) {
        setReferralCode(json.referralCode);
        setStats(json.stats);
        setSettings(json.settings);
        setJoinedUsers(json.joinedUsers || []);
        setCommissionHistory(json.commissionHistory || []);
      }
    } catch {
      showToast({
        type: "error",
        title: "Gagal Memuat Data Referral",
        description: "Periksa koneksi internet Anda.",
      });
    } finally {
      setLoading(false);
    }
  }, [router, showToast]);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const referralLink = `${
    origin || ""
  }/register?ref=${encodeURIComponent(referralCode)}`;

  const handleCopy = async (text: string, type: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      showToast({
        type: "success",
        title:
          type === "code"
            ? "Kode Referral Disalin!"
            : "Link Referral Disalin!",
        description: text,
      });
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      showToast({
        type: "error",
        title: "Gagal Menyalin",
        description: "Salin teks secara manual.",
      });
    }
  };

  return (
    <AppShell
      title="Referral"
      subtitle="Ajak rekan bergabung & dapatkan komisi otomatis dari transaksi terverifikasi"
    >
      {loading ? (
        <div className="space-y-5">
          <div className="h-44 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 1. KODE & LINK REFERRAL HERO CARD */}
          <section className="rounded-2xl bg-gradient-to-br from-[#ECFDF5] via-white to-[#E6F9F1] border border-[#B7E4D7] p-5 sm:p-6 shadow-2xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#B7E4D7] text-xs font-bold text-[#059669]">
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {settings.multiTierReferralEnabled
                      ? `Sistem Referral Bertingkat Aktif (Level 1: ${settings.commissionLevel1Percent}% • Level 2: ${settings.commissionLevel2Percent}%)`
                      : `Komisi Referral Langsung ${settings.commissionLevel1Percent}%`}
                  </span>
                </div>
                <h2 className="mt-2.5 text-lg sm:text-xl font-extrabold text-[#172033]">
                  Bagikan Kode & Link Referral Anda
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  Komisi dihitung secara otomatis dan transparan hanya dari
                  transaksi pendapatan yang benar-benar valid pada buku besar
                  sistem.
                </p>
              </div>

              <div className="w-full lg:w-[440px] space-y-3">
                {/* Referral Code Box */}
                <div className="p-3 rounded-xl bg-white border border-[#B7E4D7] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Kode Referral Anda
                    </span>
                    <span className="text-base font-extrabold tracking-wider text-[#059669]">
                      {referralCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(referralCode, "code")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] text-xs font-bold transition-all active:scale-[0.98] shrink-0"
                  >
                    {copiedType === "code" ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedType === "code" ? "Tersalin" : "Copy"}</span>
                  </button>
                </div>

                {/* Referral Link Box */}
                <div className="p-3 rounded-xl bg-white border border-[#B7E4D7] flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Link Pendaftaran Referral
                    </span>
                    <p className="text-xs font-semibold text-[#172033] truncate">
                      {referralLink}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(referralLink, "link")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold transition-all active:scale-[0.98] shrink-0"
                  >
                    {copiedType === "link" ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedType === "link" ? "Tersalin" : "Copy Link"}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. TIGA CARD STATISTIK REFERRAL */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-surface card-surface-hover p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] border border-[#B7E4D7] text-[#059669] flex items-center justify-center shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">
                  Total Referral
                </p>
                <p className="text-2xl font-extrabold text-[#172033]">
                  {formatNumber(stats.totalReferrals)}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  L1: {stats.tier1Count} • L2: {stats.tier2Count} pengguna
                </p>
              </div>
            </div>

            <div className="card-surface card-surface-hover p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">
                  Referral Aktif
                </p>
                <p className="text-2xl font-extrabold text-[#172033]">
                  {formatNumber(stats.activeReferrals)}
                </p>
                <p className="text-[11px] text-sky-600 font-semibold mt-0.5">
                  Akun terverifikasi & aktif
                </p>
              </div>
            </div>

            <div className="card-surface card-surface-hover p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center shrink-0">
                <Coins className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">
                  Total Komisi
                </p>
                <p className="text-xl sm:text-2xl font-extrabold text-[#059669]">
                  {formatRupiah(stats.totalCommission)}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Otomatis masuk saldo utama
                </p>
              </div>
            </div>
          </section>

          {/* 3. DAFTAR PENGGUNA BERGABUNG & RIWAYAT KOMISI */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Joined Users */}
            <div className="lg:col-span-5 card-surface p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#172033]">
                    Daftar Pengguna Bergabung
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Jaringan referral yang mendaftar dengan kode Anda
                  </p>
                </div>
                <Award className="w-5 h-5 text-[#059669]" />
              </div>

              {joinedUsers.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-bold text-[#172033]">
                    Belum Ada Referral Bergabung
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Salin dan bagikan tautan referral di atas kepada rekan Anda.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {joinedUsers.map((u) => (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: u.avatarColor }}
                        >
                          {u.username.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-[#172033] truncate">
                              @{u.username}
                            </p>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                u.tierLevel === 1
                                  ? "bg-[#ECFDF5] text-[#059669]"
                                  : "bg-violet-50 text-violet-700"
                              }`}
                            >
                              Level {u.tierLevel}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {u.maskedEmail} • {formatDateId(u.joinedAt)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.status === "active"
                              ? "bg-[#ECFDF5] text-[#059669]"
                              : "bg-slate-100 text-[#64748B]"
                          }`}
                        >
                          {u.status === "active" ? "Aktif" : "Nonaktif"}
                        </span>
                        <p className="text-xs font-extrabold text-[#172033] mt-1">
                          {formatRupiah(u.totalCommissionContributed)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Commission History */}
            <div className="lg:col-span-7 card-surface p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#172033]">
                    Riwayat Komisi Terverifikasi
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Dihitung langsung dari transaksi valid jaringan referral Anda
                  </p>
                </div>
              </div>

              {commissionHistory.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-bold text-[#172033]">
                    Belum Ada Riwayat Komisi
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Komisi otomatis tercatat saat referral Anda menyelesaikan
                    transaksi valid.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {commissionHistory.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#172033]">
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#059669]" />
                            Dari @{item.sourceUsername}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-bold">
                            Level {item.tierLevel} ({item.commissionRatePercent}
                            %)
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-1 line-clamp-1">
                          {item.description}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          Nilai dasar:{" "}
                          {formatRupiah(item.baseTransactionAmount)} •{" "}
                          {formatDateTimeId(item.createdAt)}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-sm font-extrabold text-[#059669]">
                          +{formatRupiah(item.commissionAmount)}
                        </p>
                        <span className="text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
                          Masuk Saldo
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
