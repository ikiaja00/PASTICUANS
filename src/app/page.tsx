"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Smartphone,
  WifiOff,
  Send,
  Coins,
  ArrowUpRight,
  Plus,
  MessageSquare,
  Users,
  UserCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Trophy,
  ChevronRight,
  Mail,
  Phone,
  Shield,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/components/AuthContext";
import {
  formatRupiah,
  formatNumber,
  maskEmail,
  maskPhone,
  formatDateTimeId,
} from "@/lib/format";

interface DashboardData {
  user: {
    id: string;
    username: string;
    email: string;
    fullName: string;
    phone: string;
    role: string;
    isOnline: boolean;
    referralCode: string;
    profileCompletion: number;
  };
  stats: {
    activeAccounts: number;
    offlineAccounts: number;
    totalDevices: number;
    totalBlast: number;
    failedMessages: number;
    successRate: number;
    totalEarning: number;
  };
  wallet: {
    availableBalance: number;
    lockedBalance: number;
    totalEarned: number;
    totalWithdrawn: number;
  };
  quickLinks: {
    whatsappCount: number;
    activeWhatsappCount: number;
    referralCount: number;
    referralCode: string;
    profileCompletion: number;
  };
  activitySeries: Array<{
    key: string;
    label: string;
    messages: number;
    earning: number;
  }>;
  recentTransactions: Array<{
    id: string;
    type: string;
    direction: "credit" | "debit";
    amount: number;
    description: string;
    createdAt: string;
  }>;
  recentDevices: Array<{
    id: string;
    phoneNumber: string;
    deviceName: string;
    status: string;
    messagesSentCount: number;
  }>;
  settings: {
    earningPerMessageIdr: number;
    whatsappApiMode: string;
  };
}

function MiniSparkline({ color, points }: { color: string; points: string }) {
  return (
    <svg viewBox="0 0 84 28" className="w-20 h-7 shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showEmail, setShowEmail] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [tambahModalOpen, setTambahModalOpen] = useState(false);
  const [sendingDemoTask, setSendingDemoTask] = useState(false);

  const router = useRouter();
  const { showToast } = useToast();
  const { refreshAuth } = useAuth();

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (res.ok) {
        setData(json);
      }
    } catch {
      showToast({
        type: "error",
        title: "Gagal Memuat Dashboard",
        description: "Periksa koneksi jaringan Anda.",
      });
    } finally {
      setLoading(false);
    }
  }, [router, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickOptInBlast = async () => {
    if (!data) return;
    const activeDevice = data.recentDevices.find((d) => d.status === "active");
    if (!activeDevice) {
      setTambahModalOpen(false);
      showToast({
        type: "info",
        title: "Hubungkan Perangkat Aktif",
        description:
          "Tambahkan atau aktifkan minimal 1 akun WhatsApp terlebih dahulu.",
      });
      router.push("/whatsapp");
      return;
    }

    setSendingDemoTask(true);
    try {
      const res = await fetch("/api/whatsapp/blast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          whatsappAccountId: activeDevice.id,
          templateName: "notifikasi_pesanan_resmi",
          optInConfirmed: true,
          recipients: [
            { phone: "+628129004411", name: "Pelanggan Terverifikasi A" },
            { phone: "+628138005522", name: "Pelanggan Terverifikasi B" },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Mengirim Template",
          description: json.error || "Terjadi kendala.",
        });
        return;
      }
      setTambahModalOpen(false);
      showToast({
        type: "success",
        title: `+${formatRupiah(json.totalRewardCredited)} Masuk ke Saldo!`,
        description: `${json.sentCount} pesan template opt-in berhasil tercatat di buku besar transaksi.`,
      });
      await Promise.all([loadDashboard(), refreshAuth()]);
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Tidak dapat memproses pengiriman.",
      });
    } finally {
      setSendingDemoTask(false);
    }
  };

  // Compute SVG chart coordinates
  const series = data?.activitySeries || [];
  const maxMsg = Math.max(4, ...series.map((s) => s.messages));
  const chartWidth = 640;
  const chartHeight = 185;
  const padX = 28;
  const padTop = 20;
  const padBottom = 30;
  const innerW = chartWidth - padX * 2;
  const innerH = chartHeight - padTop - padBottom;

  const chartCoords = series.map((item, idx) => {
    const x =
      series.length > 1
        ? padX + (idx / (series.length - 1)) * innerW
        : padX + innerW / 2;
    const y = padTop + innerH - (item.messages / maxMsg) * innerH;
    return { ...item, x, y };
  });

  const linePath = chartCoords
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    chartCoords.length > 0
      ? `${linePath} L ${chartCoords[chartCoords.length - 1].x.toFixed(1)} ${
          padTop + innerH
        } L ${chartCoords[0].x.toFixed(1)} ${padTop + innerH} Z`
      : "";

  return (
    <AppShell
      title="Dashboard"
      subtitle="Ringkasan performa akun WhatsApp, saldo buku besar, dan aktivitas real-time"
      headerAction={
        <Link
          href="/whatsapp"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold shadow-xs transition-all active:scale-[0.98]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah WhatsApp</span>
        </Link>
      }
    >
      {loading || !data ? (
        <div className="space-y-5">
          <div className="h-36 rounded-2xl bg-[#ECFDF5] border border-[#B7E4D7] animate-pulse" />
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 h-64 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
            <div className="lg:col-span-5 h-64 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. WELCOME CARD (Screenshot 1 Hero Banner Style) */}
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#ECFDF5] via-[#F2FCF8] to-[#DDFBEE] border border-[#B7E4D7] px-5 py-6 sm:px-8 sm:py-7 shadow-2xs">
            <div className="relative z-10 flex items-center justify-between gap-4">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 border border-[#B7E4D7] text-[11px] font-semibold text-[#059669] mb-2.5">
                  <Sparkles className="w-3 h-3" />
                  <span>Sistem Aktif • Buku Besar Real-Time</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#172033] tracking-tight">
                  Halo, {data.user.username}! <span aria-hidden="true">👋</span>
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  Selamat datang di dashboard{" "}
                  <span className="font-bold text-[#059669]">CUANTERUS</span>.
                  Pantau koneksi perangkat WhatsApp, komisi referral, dan saldo
                  penarikan Anda hari ini.
                </p>
              </div>

              {/* Right Illustration (Clean Emerald Rocket & Floating Chat Bubbles like Screenshot 1) */}
              <div className="hidden sm:flex items-center justify-center shrink-0 pr-2">
                <svg
                  viewBox="0 0 180 110"
                  className="w-40 h-24 overflow-visible"
                  aria-hidden="true"
                >
                  <circle cx="32" cy="24" r="6" fill="#A7F3D0" opacity="0.8" />
                  <circle cx="156" cy="20" r="8" fill="#6EE7B7" opacity="0.5" />
                  <circle cx="145" cy="86" r="14" fill="#A7F3D0" opacity="0.45" />
                  {/* Floating Chat Pill Left */}
                  <rect
                    x="18"
                    y="56"
                    width="36"
                    height="22"
                    rx="11"
                    fill="#FFFFFF"
                    stroke="#B7E4D7"
                    strokeWidth="1.5"
                  />
                  <circle cx="29" cy="67" r="2" fill="#059669" />
                  <circle cx="36" cy="67" r="2" fill="#059669" />
                  <circle cx="43" cy="67" r="2" fill="#059669" />
                  {/* Emerald Rocket */}
                  <g transform="translate(88, 12) rotate(22)">
                    <path
                      d="M22 4 C34 18 36 42 32 62 L12 62 C8 42 10 18 22 4 Z"
                      fill="#FFFFFF"
                      stroke="#059669"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M22 4 C28 11 31 20 32 28 L12 28 C13 20 16 11 22 4 Z"
                      fill="#059669"
                    />
                    <circle
                      cx="22"
                      cy="42"
                      r="6.5"
                      fill="#D1FAE5"
                      stroke="#059669"
                      strokeWidth="2.2"
                    />
                    <path d="M12 48 L3 62 L12 60 Z" fill="#059669" />
                    <path d="M32 48 L41 62 L32 60 Z" fill="#059669" />
                    <path
                      d="M17 62 Q22 76 27 62"
                      fill="#10B981"
                      opacity="0.85"
                    />
                  </g>
                </svg>
              </div>
            </div>
          </section>

          {/* 2. EMPAT CARD STATISTIK (Aktif, Offline, Blast, Earning) */}
          <section className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
            {/* Card 1: Aktif */}
            <div className="card-surface card-surface-hover p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#ECFDF5] border border-[#B7E4D7] flex items-center justify-center text-[#059669] shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                  Online
                </span>
              </div>
              <div className="mt-3.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#64748B]">Aktif</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#172033] mt-0.5">
                    {formatNumber(data.stats.activeAccounts)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#059669] mt-0.5 truncate">
                    dari {data.stats.totalDevices} perangkat
                  </p>
                </div>
                <div className="hidden sm:block">
                  <MiniSparkline
                    color="#059669"
                    points="2,22 18,19 34,21 50,11 66,14 82,5"
                  />
                </div>
              </div>
            </div>

            {/* Card 2: Offline */}
            <div className="card-surface card-surface-hover p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <WifiOff className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                  Terputus
                </span>
              </div>
              <div className="mt-3.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#64748B]">Offline</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#172033] mt-0.5">
                    {formatNumber(data.stats.offlineAccounts)}
                  </p>
                  <p className="text-[11px] font-semibold text-amber-600 mt-0.5 truncate">
                    {data.stats.offlineAccounts === 0
                      ? "Semua stabil"
                      : "Perlu sinkronisasi"}
                  </p>
                </div>
                <div className="hidden sm:block">
                  <MiniSparkline
                    color="#D97706"
                    points="2,14 18,16 34,12 50,18 66,15 82,17"
                  />
                </div>
              </div>
            </div>

            {/* Card 3: Blast */}
            <div className="card-surface card-surface-hover p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
                  <Send className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[11px] font-semibold">
                  Opt-In
                </span>
              </div>
              <div className="mt-3.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#64748B]">Blast</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#172033] mt-0.5">
                    {formatNumber(data.stats.totalBlast)}
                  </p>
                  <p className="text-[11px] font-semibold text-sky-600 mt-0.5 truncate">
                    {data.stats.successRate}% terkirim
                  </p>
                </div>
                <div className="hidden sm:block">
                  <MiniSparkline
                    color="#0284C7"
                    points="2,24 18,20 34,15 50,17 66,9 82,4"
                  />
                </div>
              </div>
            </div>

            {/* Card 4: Earning */}
            <div className="card-surface card-surface-hover p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-center text-violet-600 shrink-0">
                  <Coins className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 text-[11px] font-semibold">
                  Akumulasi
                </span>
              </div>
              <div className="mt-3.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#64748B]">Earning</p>
                  <p className="text-lg sm:text-xl font-extrabold text-[#172033] mt-0.5 truncate">
                    {formatRupiah(data.stats.totalEarning)}
                  </p>
                  <p className="text-[11px] font-semibold text-violet-600 mt-0.5 truncate">
                    Transaksi valid
                  </p>
                </div>
                <div className="hidden sm:block">
                  <MiniSparkline
                    color="#7C3AED"
                    points="2,23 18,18 34,19 50,12 66,8 82,3"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 3. BALANCE CARD + QUICK LINKS */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Balance Card */}
            <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-[#059669] via-[#05875f] to-[#046c4e] text-white p-6 shadow-md shadow-emerald-900/10 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10 pointer-events-none" />
              <div className="absolute right-8 -bottom-12 w-32 h-32 rounded-full bg-[#D1FAE5]/10 pointer-events-none" />

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#D1FAE5]">
                    TOTAL BALANCE
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold text-white">
                    Saldo Tersedia
                  </span>
                </div>

                <p className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight">
                  {formatRupiah(data.wallet.availableBalance)}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D1FAE5]">
                  <span>
                    Diproses:{" "}
                    <strong className="text-white">
                      {formatRupiah(data.wallet.lockedBalance)}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Total Dicairkan:{" "}
                    <strong className="text-white">
                      {formatRupiah(data.wallet.totalWithdrawn)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="relative z-10 mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/withdraw"
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#059669] hover:bg-[#ECFDF5] text-sm font-bold shadow-xs transition-all active:scale-[0.98]"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Withdraw</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setTambahModalOpen(true)}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-sm font-semibold transition-all active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah</span>
                </button>
              </div>
            </div>

            {/* Quick Links (WhatsApp, Referral, Profil) */}
            <div className="lg:col-span-6 card-surface p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-base font-bold text-[#172033]">
                    Quick Link
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Akses cepat pengelolaan akun Anda
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Link
                  href="/whatsapp"
                  className="group p-4 rounded-xl bg-[#F8FCFA] hover:bg-[#ECFDF5] border border-[#D1FAE5] hover:border-[#059669]/40 transition-all flex sm:flex-col items-center sm:items-start justify-between gap-3"
                >
                  <div className="flex items-center sm:flex-col sm:items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] group-hover:bg-white text-[#059669] border border-[#B7E4D7] flex items-center justify-center shrink-0">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#172033]">
                        WhatsApp
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {data.quickLinks.activeWhatsappCount}/
                        {data.quickLinks.whatsappCount} Aktif
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#059669] sm:self-end transition-transform group-hover:translate-x-0.5" />
                </Link>

                <Link
                  href="/referral"
                  className="group p-4 rounded-xl bg-[#F8FCFA] hover:bg-[#ECFDF5] border border-[#D1FAE5] hover:border-[#059669]/40 transition-all flex sm:flex-col items-center sm:items-start justify-between gap-3"
                >
                  <div className="flex items-center sm:flex-col sm:items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] group-hover:bg-white text-[#059669] border border-[#B7E4D7] flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#172033]">
                        Referral
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {data.quickLinks.referralCount} Rekan •{" "}
                        {data.quickLinks.referralCode}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#059669] sm:self-end transition-transform group-hover:translate-x-0.5" />
                </Link>

                <Link
                  href="/profil"
                  className="group p-4 rounded-xl bg-[#F8FCFA] hover:bg-[#ECFDF5] border border-[#D1FAE5] hover:border-[#059669]/40 transition-all flex sm:flex-col items-center sm:items-start justify-between gap-3"
                >
                  <div className="flex items-center sm:flex-col sm:items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] group-hover:bg-white text-[#059669] border border-[#B7E4D7] flex items-center justify-center shrink-0">
                      <UserCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#172033]">Profil</p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {data.quickLinks.profileCompletion}% Lengkap
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-[#059669] sm:self-end transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </section>

          {/* 4. PERFORMANCE OVERVIEW + MESSAGE ACTIVITY CHART & ACCOUNT INFORMATION (Screenshot 1 Bottom Section) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Performance Overview + Area Chart */}
            <div className="lg:col-span-8 card-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#172033]">
                    Ikhtisar Performa & Aktivitas Pesan
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Statistik 12 hari terakhir untuk akun @{data.user.username}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] text-xs font-semibold text-[#172033]">
                  12 Hari Terakhir
                </span>
              </div>

              {/* Three colored summary subcards like Screenshot 1 */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#ECFDF5]/80 border border-[#B7E4D7] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white text-[#059669] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-[#059669] leading-none">
                      {formatNumber(data.stats.totalBlast)}
                    </p>
                    <p className="text-xs font-medium text-[#059669] mt-1">
                      Pesan Terkirim
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white text-rose-600 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-rose-600 leading-none">
                      {formatNumber(data.stats.failedMessages)}
                    </p>
                    <p className="text-xs font-medium text-rose-600 mt-1">
                      Pesan Gagal
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white text-sky-600 flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-sky-600 leading-none">
                      {data.stats.successRate}%
                    </p>
                    <p className="text-xs font-medium text-sky-600 mt-1">
                      Tingkat Sukses
                    </p>
                  </div>
                </div>
              </div>

              {/* SVG Area Chart */}
              <div className="mt-5">
                <p className="text-xs font-bold text-[#172033] mb-2">
                  Aktivitas Pengiriman Harian
                </p>
                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                    className="w-full min-w-[460px] h-44"
                  >
                    <defs>
                      <linearGradient
                        id="emeraldArea"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#10B981"
                          stopOpacity="0.32"
                        />
                        <stop
                          offset="100%"
                          stopColor="#10B981"
                          stopOpacity="0.01"
                        />
                      </linearGradient>
                    </defs>

                    {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                      const y = padTop + innerH * ratio;
                      return (
                        <line
                          key={idx}
                          x1={padX}
                          y1={y}
                          x2={chartWidth - padX}
                          y2={y}
                          stroke="#ECFDF5"
                          strokeWidth="1.2"
                        />
                      );
                    })}

                    {areaPath && <path d={areaPath} fill="url(#emeraldArea)" />}
                    {linePath && (
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#059669"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {chartCoords.map((pt) => (
                      <g key={pt.key}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="4"
                          fill="#FFFFFF"
                          stroke="#059669"
                          strokeWidth="2.2"
                        />
                        <text
                          x={pt.x}
                          y={pt.y - 8}
                          textAnchor="middle"
                          className="fill-[#059669] text-[10px] font-bold"
                        >
                          {pt.messages}
                        </text>
                        <text
                          x={pt.x}
                          y={chartHeight - 8}
                          textAnchor="middle"
                          className="fill-[#64748B] text-[10px]"
                        >
                          {pt.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              </div>
            </div>

            {/* Right Column: Account Information + Recent Ledger */}
            <div className="lg:col-span-4 space-y-5">
              {/* Account Information Card (Screenshot 1 Right Card) */}
              <div className="card-surface p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#172033]">
                      Informasi Akun
                    </h3>
                    <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                  </div>
                  <Link
                    href="/profil"
                    className="text-xs font-semibold text-[#059669] hover:underline"
                  >
                    Ubah
                  </Link>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-[#ECFDF5]">
                    <span className="flex items-center gap-2 text-[#64748B]">
                      <UserCircle className="w-4 h-4" />
                      Username
                    </span>
                    <span className="font-bold text-[#172033]">
                      {data.user.username}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-[#ECFDF5] gap-2">
                    <span className="flex items-center gap-2 text-[#64748B] shrink-0">
                      <Mail className="w-4 h-4" />
                      Email
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-[#172033] truncate">
                        {showEmail ? data.user.email : maskEmail(data.user.email)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowEmail((v) => !v)}
                        className="p-1 rounded-md hover:bg-[#ECFDF5] text-[#64748B] hover:text-[#059669]"
                        aria-label="Tampilkan atau sembunyikan email"
                      >
                        {showEmail ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-[#ECFDF5] gap-2">
                    <span className="flex items-center gap-2 text-[#64748B] shrink-0">
                      <Phone className="w-4 h-4" />
                      Telepon
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-[#172033] truncate">
                        {showPhone
                          ? data.user.phone || "-"
                          : maskPhone(data.user.phone)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPhone((v) => !v)}
                        className="p-1 rounded-md hover:bg-[#ECFDF5] text-[#64748B] hover:text-[#059669]"
                        aria-label="Tampilkan atau sembunyikan nomor telepon"
                      >
                        {showPhone ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="flex items-center gap-2 text-[#64748B]">
                      <Shield className="w-4 h-4" />
                      Peran
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#059669] font-bold capitalize">
                      {data.user.role === "admin" ? "Admin" : "Member"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Recent Wallet Ledger Feed */}
              <div className="card-surface p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#172033]">
                    Mutasi Saldo Terbaru
                  </h3>
                  <Link
                    href="/withdraw"
                    className="text-xs font-semibold text-[#059669] hover:underline"
                  >
                    Semua
                  </Link>
                </div>

                {data.recentTransactions.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-4 text-center">
                    Belum ada mutasi transaksi.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {data.recentTransactions.slice(0, 4).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#F8FCFA] border border-[#ECFDF5]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#172033] truncate">
                            {tx.description}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {formatDateTimeId(tx.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold shrink-0 ${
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
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* MODAL TOMBOL TAMBAH (Hubungkan WhatsApp atau Kirim Kampanye Opt-In Resmi) */}
      {tambahModalOpen && data && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#B7E4D7] shadow-xl p-6 animate-page-enter">
            <h3 className="text-lg font-extrabold text-[#172033]">
              Tambah Aktivitas & Saldo
            </h3>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              Saldo Cuanterus berasal dari buku besar transaksi nyata (pengiriman
              template resmi WhatsApp opt-in & komisi referral valid).
            </p>

            <div className="mt-4 space-y-3">
              <Link
                href="/whatsapp"
                onClick={() => setTambahModalOpen(false)}
                className="w-full p-4 rounded-xl border border-[#B7E4D7] bg-[#ECFDF5]/60 hover:bg-[#ECFDF5] flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#059669] text-white flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#172033]">
                      + Tambah Akun WhatsApp
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Hubungkan perangkat baru untuk menerima & mengirim pesan
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#059669]" />
              </Link>

              <button
                type="button"
                disabled={sendingDemoTask}
                onClick={handleQuickOptInBlast}
                className="w-full p-4 rounded-xl border border-[#D1FAE5] bg-white hover:bg-[#F8FCFA] flex items-center justify-between gap-3 text-left transition-colors disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] border border-[#B7E4D7] flex items-center justify-center shrink-0">
                    <Send className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#172033]">
                      {sendingDemoTask
                        ? "Memproses Pengiriman..."
                        : "Kirim 2 Template Opt-In Terverifikasi"}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Mode Demo Resmi • Insentif{" "}
                      {formatRupiah(data.settings.earningPerMessageIdr * 2)}{" "}
                      masuk ke ledger
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B]" />
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setTambahModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-slate-100"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
