"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  Wallet,
  UserCircle,
  ShieldCheck,
  LogOut,
  Sparkles,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { ConfirmModal } from "./ConfirmModal";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MAIN_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/whatsapp", label: "WhatsApp", icon: MessageSquare },
  { href: "/referral", label: "Referral", icon: Users },
  { href: "/withdraw", label: "Withdraw", icon: Wallet },
  { href: "/profil", label: "Profil", icon: UserCircle },
];

export function CuanterusLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-xl bg-[#059669] flex items-center justify-center shadow-sm shadow-emerald-700/20 shrink-0">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-5 h-5 text-white"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="text-lg font-extrabold tracking-tight text-[#172033]">
            Cuan<span className="text-[#059669]">terus</span>
          </span>
        </div>
      )}
    </div>
  );
}

export function AppShell({
  title,
  subtitle,
  headerAction,
  children,
}: {
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const initials = (user?.fullName || user?.username || "TW")
    .split(/[\s_]+/)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const isNavActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-[#F3FBF7] flex flex-col lg:flex-row">
        <aside className="hidden lg:flex w-64 bg-white border-r border-[#D1FAE5] p-5 flex-col gap-4">
          <div className="h-9 w-36 rounded-xl bg-[#ECFDF5] animate-pulse" />
          <div className="space-y-2 mt-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-11 w-full rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        </aside>
        <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-5">
          <div className="h-14 w-full rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
          <div className="h-32 w-full rounded-2xl bg-[#ECFDF5] border border-[#B7E4D7] animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3FBF7] text-[#172033] flex flex-col lg:flex-row">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#D1FAE5] z-30">
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#ECFDF5]">
          <Link href="/" className="focus:outline-none">
            <CuanterusLogo />
          </Link>
        </div>

        <nav className="flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto">
          {MAIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                  active
                    ? "bg-[#ECFDF5] text-[#059669] font-semibold border border-[#B7E4D7] shadow-2xs"
                    : "text-[#64748B] hover:text-[#172033] hover:bg-[#F8FCFA] font-medium border border-transparent"
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? "text-[#059669]" : "text-[#64748B]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {user?.role === "admin" && (
            <div className="pt-4 mt-4 border-t border-[#ECFDF5]">
              <p className="px-3.5 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Panel Sistem
              </p>
              <Link
                href="/admin"
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                  isNavActive("/admin")
                    ? "bg-[#059669] text-white font-semibold shadow-sm"
                    : "text-[#059669] bg-[#ECFDF5]/60 hover:bg-[#ECFDF5] font-semibold border border-[#B7E4D7]"
                }`}
              >
                <ShieldCheck className="w-[18px] h-[18px] shrink-0" />
                <span>Admin Panel</span>
              </Link>
            </div>
          )}
        </nav>

        {/* Bottom Callout Card (Screenshot 1 left-bottom style) */}
        <div className="px-4 pb-3">
          <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#B7E4D7]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#059669]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Komisi Referral Aktif</span>
            </div>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              Bagikan kode{" "}
              <span className="font-bold text-[#172033]">
                {user?.referralCode || "CUANTERUS"}
              </span>{" "}
              & raih komisi dari transaksi valid.
            </p>
            <Link
              href="/referral"
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition-all active:scale-[0.98]"
            >
              <span>Lihat Referral</span>
            </Link>
          </div>
        </div>

        {/* Bottom User Profile & Quick Role Switcher */}
        <div className="p-3.5 border-t border-[#ECFDF5] relative">
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[#F8FCFA] transition-colors text-left"
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
              style={{ backgroundColor: user?.avatarColor || "#059669" }}
            >
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-[#172033] truncate">
                {user?.username || "pengguna"}
              </p>
              <p className="text-[11px] text-[#64748B] truncate">
                {user?.email || "-"}
              </p>
            </div>
            </button>
        </div>
      </aside>

      {/* MAIN CONTENT COLUMN */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* TOP HEADER */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#D1FAE5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            {/* Left: Mobile Logo or Desktop Page Title */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden">
                <Link href="/">
                  <CuanterusLogo />
                </Link>
              </div>
              <div className="hidden lg:block min-w-0">
                <h1 className="text-xl font-extrabold text-[#172033] truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-[#64748B] truncate">{subtitle}</p>
                )}
              </div>
            </div>

            {/* Right: Role Pill, Online Status + Username + Avatar, Logout Button */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {user?.role === "admin" ? (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#ECFDF5] border border-[#B7E4D7] text-[#059669] text-xs font-semibold hover:bg-[#D1FAE5] transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Admin Panel</span>
                </Link>
              ) : null}

              {/* Status Online + Username Pill */}
              <div className="inline-flex items-center gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white border border-[#B7E4D7] shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse-soft shrink-0" />
                <span className="text-xs font-semibold text-[#059669] hidden sm:inline">
                  Online
                </span>
                <span className="hidden sm:inline text-[#D1FAE5]">|</span>
                <span className="text-xs font-semibold text-[#172033] max-w-[96px] sm:max-w-[140px] truncate">
                  {user?.username || "member"}
                </span>
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                  style={{ backgroundColor: user?.avatarColor || "#059669" }}
                >
                  {initials}
                </div>
              </div>

              {headerAction && (
                <div className="hidden sm:block">{headerAction}</div>
              )}

              {/* Tombol Keluar */}
              <button
                type="button"
                onClick={() => setLogoutModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-red-50 text-[#172033] hover:text-red-600 border border-[#D1FAE5] hover:border-red-200 text-xs font-semibold transition-all active:scale-[0.98]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        {/* PAGE BODY */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:py-7 animate-page-enter">
          {/* Mobile Page Heading */}
          <div className="lg:hidden flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-[#172033] truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-[#64748B] mt-0.5 line-clamp-2">
                  {subtitle}
                </p>
              )}
            </div>
            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </div>

          {children}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION (Fixed 5 Menus, Emerald Active Pill) */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#B7E4D7] px-2 py-2 shadow-[0_-4px_20px_rgba(5,150,105,0.08)]"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1">
          {MAIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl transition-all duration-150 ${
                  active
                    ? "bg-[#059669] text-white shadow-sm shadow-emerald-700/25 font-semibold"
                    : "text-[#64748B] hover:text-[#172033] hover:bg-[#ECFDF5]/60 font-medium"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] leading-none truncate max-w-full">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <ConfirmModal
        open={logoutModalOpen}
        title="Keluar dari Akun Cuanterus?"
        description="Anda akan keluar dari sesi saat ini dan dapat masuk kembali kapan saja menggunakan username/email dan kata sandi Anda."
        confirmLabel="Ya, Keluar"
        cancelLabel="Batal"
        variant="danger"
        onConfirm={() => {
          setLogoutModalOpen(false);
          logout();
        }}
        onClose={() => setLogoutModalOpen(false)}
      />
    </div>
  );
}
