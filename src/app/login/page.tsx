"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogIn,
  Lock,
  User,
  ShieldCheck,
  Sparkles,
  Eye,
  EyeOff,
} from "lucide-react";
import { CuanterusLogo } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/components/AuthContext";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const router = useRouter();
  const { showToast } = useToast();
  const { refreshAuth } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Masuk",
          description: json.error || "Periksa kembali username dan password.",
        });
        return;
      }

      await refreshAuth();
      showToast({
        type: "success",
        title: `Selamat Datang, @${json.user.username}!`,
        description: "Anda berhasil masuk ke dashboard Cuanterus.",
      });
      router.push(json.user.role === "admin" ? "/admin" : "/");
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Tidak dapat menghubungi server autentikasi.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#ECFDF5] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#B7E4D7] shadow-xl shadow-emerald-900/5 p-6 sm:p-8 animate-page-enter">
        <div className="flex flex-col items-center text-center">
          <CuanterusLogo />
          <h1 className="mt-4 text-xl font-extrabold text-[#172033]">
            Masuk ke Akun Cuanterus
          </h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Kelola akun WhatsApp, komisi referral, dan penarikan dana Anda
          </p>
        </div>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#172033] mb-1">
              Username atau Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Username atau email"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#172033] mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi Anda"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172033]"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold shadow-xs transition-all active:scale-[0.98] disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? "Memverifikasi..." : "Masuk Sekarang"}</span>
          </button>
        </form>


        <p className="mt-6 text-center text-xs text-[#64748B]">
          Belum memiliki akun?{" "}
          <Link
            href="/register"
            className="font-bold text-[#059669] hover:underline"
          >
            Daftar Akun Baru
          </Link>
        </p>
      </div>
    </div>
  );
}
