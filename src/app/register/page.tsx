"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { UserPlus, User, Mail, Phone, Lock, Gift } from "lucide-react";
import { CuanterusLogo } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/components/AuthContext";

function RegisterFormContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { showToast } = useToast();
  const { refreshAuth } = useAuth();

  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const refParam = searchParams.get("ref");
    if (refParam) {
      setReferralCode(refParam.toUpperCase());
    }
  }, [searchParams]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          fullName,
          email,
          phone,
          password,
          referralCode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Pendaftaran Gagal",
          description: json.error || "Periksa kembali data yang Anda isi.",
        });
        return;
      }

      await refreshAuth();
      showToast({
        type: "success",
        title: "Akun Berhasil Dibuat!",
        description: `Selamat datang di Cuanterus, @${json.user.username}!`,
      });
      router.push("/");
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleRegister} className="mt-6 space-y-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-[#172033] mb-1">
            Username
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              value={username}
              onChange={(e) =>
                setUsername(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
                )
              }
              placeholder="contoh: rina_toko"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#172033] mb-1">
            Nama Lengkap
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nama lengkap Anda"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#172033] mb-1">
          Alamat Email
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-[#172033] mb-1">
            Nomor Telepon
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+62812xxxxxxx"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#172033] mb-1">
            Kode Referral{" "}
            <span className="font-normal text-[#64748B]">(Opsional)</span>
          </label>
          <div className="relative">
            <Gift className="w-4 h-4 text-[#059669] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="Misal: BUDI2026"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#ECFDF5]/60 border border-[#B7E4D7] text-xs font-bold text-[#059669] focus:outline-none focus:border-[#059669]"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#172033] mb-1">
          Password
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 6 karakter"
            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold shadow-xs transition-all active:scale-[0.98] disabled:opacity-60"
      >
        <UserPlus className="w-4 h-4" />
        <span>{submitting ? "Mendaftarkan..." : "Daftar Sekarang"}</span>
      </button>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#ECFDF5] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#B7E4D7] shadow-xl shadow-emerald-900/5 p-6 sm:p-8 animate-page-enter">
        <div className="flex flex-col items-center text-center">
          <CuanterusLogo />
          <h1 className="mt-4 text-xl font-extrabold text-[#172033]">
            Buat Akun Baru Cuanterus
          </h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Mulai kelola perangkat WhatsApp Business resmi & program referral
          </p>
        </div>

        <Suspense
          fallback={
            <div className="mt-6 h-56 rounded-2xl bg-slate-100 animate-pulse" />
          }
        >
          <RegisterFormContent />
        </Suspense>

        <p className="mt-6 text-center text-xs text-[#64748B]">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-bold text-[#059669] hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
