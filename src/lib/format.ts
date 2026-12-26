export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("id-ID").format(num || 0);
}

export function maskBankAccount(accountNumber: string): string {
  const cleaned = (accountNumber || "").replace(/\s+/g, "");
  if (!cleaned) return "-";
  if (cleaned.length <= 4) return cleaned;
  const visibleEnd = cleaned.slice(-4);
  const visibleStart = cleaned.slice(0, 2);
  const middleLen = Math.max(4, cleaned.length - 6);
  return `${visibleStart}${"*".repeat(middleLen)}${visibleEnd}`;
}

export function maskEmail(email: string): string {
  if (!email || !email.includes("@")) return email || "-";
  const [local, domain] = email.split("@");
  if (local.length <= 2) return `${local[0] ?? "*"}***@${domain}`;
  return `${local[0]}${"*".repeat(Math.min(8, local.length - 1))}@${domain}`;
}

export function maskPhone(phone: string): string {
  const cleaned = (phone || "").trim();
  if (!cleaned) return "-";
  if (cleaned.length <= 6) return cleaned;
  const prefix = cleaned.slice(0, 3);
  const suffix = cleaned.slice(-4);
  return `${prefix}${"*".repeat(Math.min(9, cleaned.length - 7))}${suffix}`;
}

export function formatDateId(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "-";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeId(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "-";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export interface ProfileCompletionInput {
  username?: string | null;
  email?: string | null;
  fullName?: string | null;
  phone?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolder?: string | null;
}

export function calculateProfileCompletion(profile: ProfileCompletionInput): {
  percentage: number;
  completedCount: number;
  totalCount: number;
  missingFields: string[];
} {
  const checks: Array<{ label: string; filled: boolean }> = [
    { label: "Username", filled: Boolean(profile.username?.trim()) },
    { label: "Email", filled: Boolean(profile.email?.trim()) },
    { label: "Nama Lengkap", filled: Boolean(profile.fullName?.trim()) },
    { label: "Nomor Telepon", filled: Boolean(profile.phone?.trim()) },
    { label: "Nama Bank", filled: Boolean(profile.bankName?.trim()) },
    { label: "Nomor Rekening", filled: Boolean(profile.bankAccountNumber?.trim()) },
    { label: "Nama Pemilik Rekening", filled: Boolean(profile.bankAccountHolder?.trim()) },
  ];

  const completedCount = checks.filter((c) => c.filled).length;
  const totalCount = checks.length;
  const percentage = Math.round((completedCount / totalCount) * 100);
  const missingFields = checks.filter((c) => !c.filled).map((c) => c.label);

  return { percentage, completedCount, totalCount, missingFields };
}
