-- ============================================================================
-- CUANTERUS — COMPLETE POSTGRESQL & SUPABASE DATABASE SCHEMA + RLS POLICIES
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(64) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(150) NOT NULL DEFAULT '',
  phone VARCHAR(32) NOT NULL DEFAULT '',
  bank_name VARCHAR(80) NOT NULL DEFAULT '',
  bank_account_number VARCHAR(64) NOT NULL DEFAULT '',
  bank_account_holder VARCHAR(150) NOT NULL DEFAULT '',
  referral_code VARCHAR(32) NOT NULL UNIQUE,
  referred_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_online BOOLEAN NOT NULL DEFAULT true,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  avatar_color VARCHAR(24) NOT NULL DEFAULT '#059669',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. WHATSAPP ACCOUNTS
CREATE TABLE IF NOT EXISTS public.whatsapp_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone_number VARCHAR(32) NOT NULL,
  device_name VARCHAR(120) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'offline')),
  connection_mode VARCHAR(32) NOT NULL DEFAULT 'demo' CHECK (connection_mode IN ('official_cloud_api', 'demo')),
  waba_id VARCHAR(80) NOT NULL DEFAULT '',
  phone_number_id VARCHAR(80) NOT NULL DEFAULT '',
  quality_rating VARCHAR(24) NOT NULL DEFAULT 'GREEN',
  daily_limit INTEGER NOT NULL DEFAULT 250,
  messages_sent_count INTEGER NOT NULL DEFAULT 0,
  messages_received_count INTEGER NOT NULL DEFAULT 0,
  opt_in_verified BOOLEAN NOT NULL DEFAULT true,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_sync_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. WHATSAPP MESSAGES
CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  whatsapp_account_id UUID NOT NULL REFERENCES public.whatsapp_accounts(id) ON DELETE CASCADE,
  recipient_phone VARCHAR(32) NOT NULL,
  recipient_name VARCHAR(120) NOT NULL DEFAULT '',
  template_name VARCHAR(100) NOT NULL,
  message_content TEXT NOT NULL,
  direction VARCHAR(16) NOT NULL DEFAULT 'outbound',
  opt_in_confirmed BOOLEAN NOT NULL DEFAULT true,
  is_demo BOOLEAN NOT NULL DEFAULT true,
  status VARCHAR(24) NOT NULL DEFAULT 'delivered',
  reward_amount INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. WALLETS
CREATE TABLE IF NOT EXISTS public.wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  available_balance INTEGER NOT NULL DEFAULT 0 CHECK (available_balance >= 0),
  locked_balance INTEGER NOT NULL DEFAULT 0 CHECK (locked_balance >= 0),
  total_earned INTEGER NOT NULL DEFAULT 0,
  total_withdrawn INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. WALLET TRANSACTIONS (IMMUTABLE LEDGER)
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type VARCHAR(36) NOT NULL,
  direction VARCHAR(12) NOT NULL CHECK (direction IN ('credit', 'debit')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reference_type VARCHAR(40) NOT NULL DEFAULT '',
  reference_id UUID,
  description TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. REFERRALS
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tier_level INTEGER NOT NULL DEFAULT 1 CHECK (tier_level IN (1, 2)),
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. REFERRAL COMMISSIONS
CREATE TABLE IF NOT EXISTS public.referral_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_transaction_id UUID NOT NULL REFERENCES public.wallet_transactions(id) ON DELETE CASCADE,
  tier_level INTEGER NOT NULL DEFAULT 1,
  commission_rate_percent INTEGER NOT NULL,
  base_transaction_amount INTEGER NOT NULL,
  commission_amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'paid',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. WITHDRAWAL REQUESTS
CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  bank_name VARCHAR(80) NOT NULL,
  bank_account_number VARCHAR(64) NOT NULL,
  bank_account_holder VARCHAR(150) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'approved', 'rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  processed_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. ADMIN SETTINGS
CREATE TABLE IF NOT EXISTS public.admin_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key VARCHAR(80) NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  updated_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. ACTIVITY LOGS
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role VARCHAR(24) NOT NULL DEFAULT 'user',
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(80) NOT NULL DEFAULT '',
  metadata TEXT NOT NULL DEFAULT '{}',
  ip_address VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) ACTIVATION & POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to check current session user ID (compatible with Supabase auth.uid() or app.current_user_id)
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = public.current_app_user_id() AND role = 'admin' AND status = 'active'
  );
$$;

-- User Isolation & Admin Policies
CREATE POLICY profiles_self_or_admin ON public.profiles
  FOR ALL USING (id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY whatsapp_accounts_owner_or_admin ON public.whatsapp_accounts
  FOR ALL USING (user_id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY whatsapp_messages_owner_or_admin ON public.whatsapp_messages
  FOR ALL USING (user_id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY wallets_owner_or_admin ON public.wallets
  FOR SELECT USING (user_id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY wallet_transactions_owner_or_admin ON public.wallet_transactions
  FOR SELECT USING (user_id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY referrals_owner_or_admin ON public.referrals
  FOR SELECT USING (referrer_id = public.current_app_user_id() OR referred_user_id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY referral_commissions_owner_or_admin ON public.referral_commissions
  FOR SELECT USING (referrer_id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY withdrawal_requests_owner_or_admin ON public.withdrawal_requests
  FOR ALL USING (user_id = public.current_app_user_id() OR public.is_app_admin());

CREATE POLICY admin_settings_read_all ON public.admin_settings
  FOR SELECT USING (true);

CREATE POLICY admin_settings_write_admin ON public.admin_settings
  FOR ALL USING (public.is_app_admin());

CREATE POLICY activity_logs_admin_only ON public.activity_logs
  FOR SELECT USING (public.is_app_admin());
