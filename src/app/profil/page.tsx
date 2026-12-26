"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserCircle,
  Lock,
  Mail,
  Phone,
  Building2,
  CreditCard,
  User,
  KeyRound,
  Save,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/ToastProvider";
import { useAuth } from "@/components/AuthContext";

const BANK_OPTIONS = [
  "",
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

export default function ProfilPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [completion, setCompletion] = useState<{
    percentage: number;
    completedCount: number;
    totalCount: number;
    missingFields: string[];
  }>({
    percentage: 0,
    completedCount: 0,
    totalCount: 7,
    missingFields: [],
  });

  const router = useRouter();
  const { showToast } = useToast();
  const { refreshAuth } = useAuth();

  const loadProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (res.ok && json.profile) {
        setUsername(json.profile.username || "");
        setFullName(json.profile.fullName || "");
        setPhone(json.profile.phone || "");
        setEmail(json.profile.email || "");
        setBankName(json.profile.bankName || "");
        setBankAccountNumber(json.profile.bankAccountNumber || "");
        setBankAccountHolder(json.profile.bankAccountHolder || "");
        setCompletion(json.completion);
      }
    } catch {
      showToast({
        type: "error",
        title: "Gagal Memuat Profil",
        description: "Silakan muat ulang halaman.",
      });
    } finally {
      setLoading(false);
    }
  }, [router, showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      showToast({
        type: "error",
        title: "Email Tidak Valid",
        description: "Masukkan alamat email dengan format yang benar.",
      });
      return;
    }

    if (newPassword || confirmNewPassword) {
      if (!currentPassword) {
        showToast({
          type: "error",
          title: "Verifikasi Diperlukan",
          description: "Masukkan password saat ini untuk mengubah password.",
        });
        return;
      }
      if (newPassword.length < 6) {
        showToast({
          type: "error",
          title: "Password Terlalu Pendek",
          description: "Password baru minimal 6 karakter.",
        });
        return;
      }
      if (newPassword !== confirmNewPassword) {
        showToast({
          type: "error",
          title: "Konfirmasi Password Tidak Cocok",
          description: "Pastikan password baru dan konfirmasinya sama persis.",
        });
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          email,
          bankName,
          bankAccountNumber,
          bankAccountHolder,
          currentPassword: newPassword ? currentPassword : "",
          newPassword: newPassword || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({
          type: "error",
          title: "Gagal Menyimpan Profil",
          description: json.error || "Periksa kembali input Anda.",
        });
        return;
      }

      setCompletion(json.completion);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");

      showToast({
        type: "success",
        title: json.passwordUpdated
          ? "Profil & Password Diperbarui!"
          : "Perubahan Profil Tersimpan!",
        description: "Data profil dan rekening Anda telah diperbarui di database.",
      });
      await refreshAuth();
    } catch {
      showToast({
        type: "error",
        title: "Kesalahan Jaringan",
        description: "Tidak dapat menyimpan perubahan ke server.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Profil"
      subtitle="Kelola informasi akun, rekening bank penarikan, dan keamanan kata sandi"
    >
      {loading ? (
        <div className="space-y-5">
          <div className="h-32 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
          <div className="h-96 rounded-2xl bg-white border border-[#D1FAE5] animate-pulse" />
        </div>
      ) : (
        <div className="max-w-4xl space-y-6">
          {/* 1. PROFILE COMPLETION CARD */}
          <section className="card-surface p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] border border-[#B7E4D7] text-[#059669] flex items-center justify-center shrink-0">
                  <UserCircle className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#172033]">
                    Kelengkapan Profil
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {completion.completedCount} dari {completion.totalCount} data
                    utama telah terisi
                  </p>
                </div>
              </div>
              <div className="sm:text-right">
                <span className="text-2xl font-extrabold text-[#059669]">
                  {completion.percentage}%
                </span>
              </div>
            </div>

            <div className="mt-4 w-full h-3.5 rounded-full bg-[#F4FBF8] border border-[#D1FAE5] overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#059669] transition-all duration-700 ease-out"
                style={{ width: `${completion.percentage}%` }}
              />
            </div>

            {completion.missingFields.length > 0 ? (
              <p className="mt-2.5 text-xs text-amber-700 font-medium">
                Belum dilengkapi: {completion.missingFields.join(", ")}. Lengkapi
                data bank agar proses withdraw berjalan otomatis.
              </p>
            ) : (
              <p className="mt-2.5 text-xs text-[#059669] font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Seluruh informasi profil dan rekening penarikan Anda sudah 100%
                lengkap!
              </p>
            )}
          </section>

          {/* 2. FORM EDIT PROFIL */}
          <form onSubmit={handleSaveProfile} className="card-surface p-5 sm:p-7 space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#172033]">
                Informasi Pribadi & Akun
              </h3>
              <p className="text-xs text-[#64748B]">
                Perbarui nama lengkap, kontak telepon, dan alamat email aktif Anda
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Username (Immutable) */}
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Username{" "}
                  <span className="font-normal text-[#64748B]">
                    (Tidak dapat diubah)
                  </span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={username}
                    readOnly
                    disabled
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-[#64748B] cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Email */}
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
                    placeholder="nama@domain.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              {/* Nama Lengkap */}
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Masukkan nama lengkap Anda"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              {/* Nomor Telepon */}
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Nomor Telepon / WhatsApp
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+62812xxxxxxxx"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>
            </div>

            {/* Rekening Bank */}
            <div className="pt-5 border-t border-[#ECFDF5]">
              <h3 className="text-base font-extrabold text-[#172033]">
                Informasi Rekening Bank Penarikan
              </h3>
              <p className="text-xs text-[#64748B]">
                Digunakan sebagai tujuan pencairan dana pada menu Withdraw
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Nama Bank
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                    >
                      {BANK_OPTIONS.map((b) => (
                        <option key={b || "empty"} value={b}>
                          {b || "-- Pilih Bank --"}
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
                      value={bankAccountNumber}
                      onChange={(e) =>
                        setBankAccountNumber(e.target.value.replace(/[^\d]/g, ""))
                      }
                      placeholder="Contoh: 7410884921"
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
                      value={bankAccountHolder}
                      onChange={(e) => setBankAccountHolder(e.target.value)}
                      placeholder="Nama sesuai rekening"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#B7E4D7] text-xs font-semibold text-[#172033] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Ubah Password */}
            <div className="pt-5 border-t border-[#ECFDF5]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-[#172033]">
                    Keamanan & Ubah Password
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Kosongkan bagian ini apabila tidak ingin mengubah password
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:underline"
                >
                  {showPasswords ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>{showPasswords ? "Sembunyikan" : "Tampilkan"}</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Password Saat Ini
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPasswords ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Verifikasi password lama"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] text-xs text-[#172033] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Password Baru
                  </label>
                  <input
                    type={showPasswords ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] text-xs text-[#172033] focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#172033] mb-1">
                    Ulangi Password Baru
                  </label>
                  <input
                    type={showPasswords ? "text" : "password"}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Konfirmasi password baru"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#D1FAE5] text-xs text-[#172033] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold shadow-xs transition-all active:scale-[0.98] disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
