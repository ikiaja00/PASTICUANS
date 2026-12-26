"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "./ToastProvider";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  phone: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  referralCode: string;
  role: "user" | "admin";
  isOnline: boolean;
  status: string;
  avatarColor: string;
  createdAt: string;
  profileCompletion: number;
}

export interface AuthWallet {
  availableBalance: number;
  lockedBalance: number;
  totalEarned: number;
  totalWithdrawn: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  wallet: AuthWallet | null;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  wallet: null,
  loading: true,
  refreshAuth: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

const PUBLIC_PATHS = ["/login", "/register"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [wallet, setWallet] = useState<AuthWallet | null>(null);
  const [loading, setLoading] = useState(true);

  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      if (data.authenticated && data.user) {
        setUser(data.user);
        setWallet(data.wallet || null);
      } else {
        setUser(null);
        setWallet(null);
        if (!PUBLIC_PATHS.includes(pathname)) {
          router.replace("/login");
        }
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [pathname, router]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setWallet(null);
      showToast({
        type: "info",
        title: "Berhasil Keluar",
        description: "Sesi Anda telah diakhiri dengan aman.",
      });
      router.push("/login");
    } catch {
      router.push("/login");
    }
  }, [router, showToast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        wallet,
        loading,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
