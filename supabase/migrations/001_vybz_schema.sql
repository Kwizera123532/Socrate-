-- VYBZ NETWORK Production Database Schema, Storage Bucket & Strict RLS Migration
-- Run in Supabase SQL Editor or via Supabase CLI (`supabase db push`)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.vybz_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Admin Users & Credentials (RBAC)
CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'editor')),
  password_hash text NOT NULL,
  password_salt text NOT NULL,
  token_version integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Admin role check helper for RLS policies (when Supabase Auth JWT is used)
CREATE OR REPLACE FUNCTION public.is_vybz_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1
      FROM public.admin_users au
      WHERE au.auth_user_id = auth.uid()
        AND au.is_active = true
        AND au.role IN ('super_admin', 'admin', 'editor')
    ),
    false
  );
$$;

-- 3. Persistent Media Assets (Supabase Storage references — NEVER expiring signed URLs)
CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL DEFAULT 'vybz-media',
  storage_path text NOT NULL UNIQUE,
  public_url text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  original_filename text,
  alt_text text,
  uploaded_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_media_assets_type_created
  ON public.media_assets (media_type, created_at DESC);

-- 4. Categories & Tags
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed standard categories safely
INSERT INTO public.categories (name, slug, description, sort_order)
VALUES
  ('Announcements', 'announcements', 'Official VYBZ NETWORK platform announcements and releases', 1),
  ('Music Releases', 'music-releases', 'Featured artist music releases and rollout campaigns', 2),
  ('Creator Spotlights', 'creator-spotlights', 'African creator stories, challenges, and highlights', 3),
  ('Opportunities', 'opportunities', 'Paid creator briefs, grants, and open calls', 4),
  ('Partnerships & Sponsors', 'partnerships-sponsors', 'Label, brand, and sponsorship programmes', 5)
ON CONFLICT (slug) DO NOTHING;

-- 5. Site Settings (Singleton JSONB configuration)
CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY DEFAULT 'default',
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Homepage & Section Banners
CREATE TABLE IF NOT EXISTS public.homepage_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  banner_key text NOT NULL UNIQUE,
  eyebrow text,
  title text NOT NULL,
  subtitle text,
  cta_label text,
  cta_url text,
  media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  image_url text,
  video_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  video_url text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Posts & Articles (`section_posts`)
CREATE TABLE IF NOT EXISTS public.section_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  section text NOT NULL,
  badge text NOT NULL DEFAULT 'Featured Update',
  title text NOT NULL,
  description text NOT NULL,
  body text,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  category_name text,
  tags text[] NOT NULL DEFAULT '{}',
  featured_image_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  image_url text,
  video_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  video_url text,
  link_label text,
  link_url text,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  is_active boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_section_posts_status_section_created
  ON public.section_posts (status, is_active, section, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_section_posts_slug
  ON public.section_posts (slug);
CREATE INDEX IF NOT EXISTS idx_section_posts_category_id
  ON public.section_posts (category_id);

-- 8. Post-to-Tag Join Table
CREATE TABLE IF NOT EXISTS public.post_tags (
  post_id uuid NOT NULL REFERENCES public.section_posts(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);

-- 9. Featured Creators Showcase
CREATE TABLE IF NOT EXISTS public.featured_creators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  primary_role text NOT NULL,
  categories text[] NOT NULL DEFAULT '{}',
  is_illustrative_sample boolean NOT NULL DEFAULT true,
  media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  image_url text,
  portrait_tone text NOT NULL DEFAULT 'gold' CHECK (portrait_tone IN ('gold', 'cobalt', 'ember', 'stone')),
  country_label text,
  audience_stats_label text,
  languages_label text,
  previous_campaigns_label text,
  portfolio_summary text NOT NULL,
  available_formats text[] NOT NULL DEFAULT '{}',
  safeguarding_note text,
  disclaimer text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Creator Accounts, Posts, Withdrawals & Payouts
CREATE TABLE IF NOT EXISTS public.creator_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  password_salt text NOT NULL,
  full_name text NOT NULL,
  stage_name text NOT NULL,
  country text NOT NULL,
  city text NOT NULL,
  whatsapp text NOT NULL,
  bio text NOT NULL DEFAULT '',
  platforms text[] NOT NULL DEFAULT '{}',
  profile_links text NOT NULL DEFAULT '',
  categories text[] NOT NULL DEFAULT '{}',
  languages text NOT NULL DEFAULT '',
  payout_method text NOT NULL DEFAULT 'Mobile Money',
  payout_details text NOT NULL DEFAULT '',
  age_confirmed boolean NOT NULL DEFAULT false,
  is_minor_with_guardian_consent boolean NOT NULL DEFAULT false,
  guardian_name text,
  guardian_contact text,
  photo_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  photo_url text,
  paid_out_usd numeric(12, 2) NOT NULL DEFAULT 0,
  manual_adjustment_usd numeric(12, 2) NOT NULL DEFAULT 0,
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  admin_dashboard_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.creator_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  creator_id uuid NOT NULL REFERENCES public.creator_accounts(id) ON DELETE CASCADE,
  creator_stage_name text NOT NULL,
  title text NOT NULL,
  platform text NOT NULL,
  content_url text NOT NULL,
  song_or_campaign text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
  admin_note text,
  base_views integer NOT NULL DEFAULT 0,
  live_rate_per_sec numeric(10, 4) NOT NULL DEFAULT 0,
  earning_per_1k_views_usd numeric(10, 2) NOT NULL DEFAULT 1.50,
  bonus_earnings_usd numeric(10, 2) NOT NULL DEFAULT 0,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_posts_creator_id ON public.creator_posts (creator_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  creator_id uuid NOT NULL REFERENCES public.creator_accounts(id) ON DELETE CASCADE,
  creator_stage_name text NOT NULL,
  amount_usd numeric(12, 2) NOT NULL,
  payout_date_label text NOT NULL,
  method text NOT NULL,
  status text NOT NULL DEFAULT 'paid' CHECK (status = 'paid'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  creator_id uuid NOT NULL REFERENCES public.creator_accounts(id) ON DELETE CASCADE,
  creator_stage_name text NOT NULL,
  creator_email text NOT NULL,
  amount_usd numeric(12, 2) NOT NULL,
  method text NOT NULL CHECK (method IN ('mpesa', 'wire_transfer', 'paypal')),
  payment_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  creator_note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'completed', 'declined')),
  admin_note text,
  transaction_ref text,
  payout_cycle_label text NOT NULL,
  payout_recorded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Artist Accounts & Submissions
CREATE TABLE IF NOT EXISTS public.artist_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  password_salt text NOT NULL,
  artist_name text NOT NULL,
  stage_name text NOT NULL,
  country text NOT NULL,
  phone_or_whatsapp text NOT NULL,
  social_links text NOT NULL DEFAULT '',
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  admin_dashboard_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.artist_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  artist_id uuid NOT NULL REFERENCES public.artist_accounts(id) ON DELETE CASCADE,
  artist_stage_name text NOT NULL,
  artist_email text NOT NULL,
  song_title text NOT NULL,
  content_link text NOT NULL,
  platform text NOT NULL,
  objective text NOT NULL,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
  admin_note text,
  base_views integer NOT NULL DEFAULT 0,
  live_rate_per_sec numeric(10, 4) NOT NULL DEFAULT 0,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_artist_submissions_artist_id ON public.artist_submissions (artist_id, created_at DESC);

-- 12. Inquiries, Contact Messages & Newsletter
CREATE TABLE IF NOT EXISTS public.collaboration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  creator_id text NOT NULL,
  creator_name text NOT NULL,
  requester_name text NOT NULL,
  requester_email text NOT NULL,
  requester_organization text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  collaboration_format text NOT NULL DEFAULT '',
  campaign_brief text NOT NULL,
  proposed_timeline text NOT NULL DEFAULT '',
  proposed_budget text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.industry_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  organization_name text NOT NULL,
  website text NOT NULL DEFAULT '',
  contact_person text NOT NULL,
  email text NOT NULL,
  country text NOT NULL,
  organization_type text NOT NULL,
  proposed_collaboration text NOT NULL,
  additional_info text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sponsorship_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  company_name text NOT NULL,
  contact_person text NOT NULL,
  email text NOT NULL,
  country text NOT NULL,
  programme text NOT NULL,
  proposed_budget text NOT NULL DEFAULT '',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  inquiry_type text NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  organization_or_role text NOT NULL DEFAULT '',
  whatsapp text,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'replied', 'archived')),
  admin_note text,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  name text,
  source text NOT NULL DEFAULT 'footer',
  status text NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'replied')),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. Security Audit Logs (No secrets/passwords/tokens)
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  actor_role text,
  actor_id text,
  ip_address text,
  path text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_created
  ON public.security_audit_logs (created_at DESC);

-- Attach updated_at triggers safely
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'admin_users',
    'media_assets',
    'categories',
    'site_settings',
    'homepage_banners',
    'section_posts',
    'featured_creators',
    'creator_accounts',
    'creator_posts',
    'withdrawal_requests',
    'artist_accounts',
    'artist_submissions'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.vybz_set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ==================== STRICT ROW LEVEL SECURITY (RLS) ====================

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.section_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.featured_creators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artist_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artist_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collaboration_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.industry_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsorship_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public Read Policies (ONLY public website content; NEVER private users/inquiries/logs)
DROP POLICY IF EXISTS "Public read published section posts" ON public.section_posts;
CREATE POLICY "Public read published section posts"
  ON public.section_posts FOR SELECT
  USING (status = 'published' AND is_active = true);

DROP POLICY IF EXISTS "Public read categories" ON public.categories;
CREATE POLICY "Public read categories"
  ON public.categories FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read tags" ON public.tags;
CREATE POLICY "Public read tags"
  ON public.tags FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read post tags" ON public.post_tags;
CREATE POLICY "Public read post tags"
  ON public.post_tags FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read site settings" ON public.site_settings;
CREATE POLICY "Public read site settings"
  ON public.site_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read active banners" ON public.homepage_banners;
CREATE POLICY "Public read active banners"
  ON public.homepage_banners FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "Public read featured creators" ON public.featured_creators;
CREATE POLICY "Public read featured creators"
  ON public.featured_creators FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read media assets" ON public.media_assets;
CREATE POLICY "Public read media assets"
  ON public.media_assets FOR SELECT
  USING (true);

-- Admin Full Access Policies (via is_vybz_admin(); service_role also bypasses RLS on server)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'admin_users',
    'media_assets',
    'categories',
    'tags',
    'site_settings',
    'homepage_banners',
    'section_posts',
    'post_tags',
    'featured_creators',
    'creator_accounts',
    'creator_posts',
    'payouts',
    'withdrawal_requests',
    'artist_accounts',
    'artist_submissions',
    'collaboration_requests',
    'industry_partners',
    'sponsorship_inquiries',
    'contact_messages',
    'newsletter_subscribers',
    'security_audit_logs'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Admin full access %I" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Admin full access %I" ON public.%I FOR ALL USING (public.is_vybz_admin()) WITH CHECK (public.is_vybz_admin());',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ==================== SUPABASE STORAGE BUCKET & POLICIES ====================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vybz-media',
  'vybz-media',
  true,
  52428800,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read vybz media objects" ON storage.objects;
CREATE POLICY "Public read vybz media objects"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'vybz-media');

DROP POLICY IF EXISTS "Admin insert vybz media objects" ON storage.objects;
CREATE POLICY "Admin insert vybz media objects"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'vybz-media' AND public.is_vybz_admin());

DROP POLICY IF EXISTS "Admin update vybz media objects" ON storage.objects;
CREATE POLICY "Admin update vybz media objects"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'vybz-media' AND public.is_vybz_admin())
  WITH CHECK (bucket_id = 'vybz-media' AND public.is_vybz_admin());

DROP POLICY IF EXISTS "Admin delete vybz media objects" ON storage.objects;
CREATE POLICY "Admin delete vybz media objects"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'vybz-media' AND public.is_vybz_admin());
