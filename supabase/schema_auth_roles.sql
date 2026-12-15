-- ============================================================================
-- RANGLISH: Skema Autentikasi 2 Role (Admin & Pelajar) + Sinkronisasi Cloud
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query
-- Bersifat idempoten (aman dijalankan ulang jika perlu).
-- ============================================================================

-- 1. TABEL PROFILES (Role: 'user' = Pelajar, 'admin' = Admin, 'developer' = Developer)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  display_name text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'developer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Pastikan constraint role pada tabel yang sudah ada ikut mendukung role 'developer'
DO $$
BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check CHECK (role IN ('user', 'admin', 'developer'));
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Helper SECURITY DEFINER agar policy RLS bisa cek role admin/developer tanpa rekursi
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'developer')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_developer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'developer'
  );
$$;

-- Trigger otomatis membuat baris profil saat user baru mendaftar (Email / Google)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data->>'display_name', ''),
      NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
      NULLIF(NEW.raw_user_meta_data->>'name', ''),
      split_part(COALESCE(NEW.email, 'Pelajar'), '@', 1)
    ),
    'user'
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id AND role = 'user');

DROP POLICY IF EXISTS "profiles_update_own_safe" ON public.profiles;
CREATE POLICY "profiles_update_own_safe"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS "profiles_admin_update_all" ON public.profiles;
CREATE POLICY "profiles_admin_update_all"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 2. TABEL RIWAYAT KOSAKATA PRIBADI PER AKUN
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_vocab_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  word_key text NOT NULL,
  teks_asli text NOT NULL,
  arti text NOT NULL,
  cara_baca text DEFAULT '',
  penggunaan jsonb NOT NULL DEFAULT '[]'::jsonb,
  catatan text DEFAULT '',
  makna_filosofis text DEFAULT '',
  original_query text DEFAULT '',
  source_type text DEFAULT 'standard',
  song_metadata jsonb,
  is_favorite boolean NOT NULL DEFAULT false,
  mastery_status text NOT NULL DEFAULT 'learning',
  review_count integer NOT NULL DEFAULT 0,
  last_reviewed_at text,
  next_review_at text,
  searched_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, word_key)
);

-- Pastikan kolom tambahan tersedia jika tabel user_vocab_history sudah dibuat versi sebelumnya
ALTER TABLE public.user_vocab_history
  ADD COLUMN IF NOT EXISTS makna_filosofis text DEFAULT '',
  ADD COLUMN IF NOT EXISTS original_query text DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS mastery_status text NOT NULL DEFAULT 'learning',
  ADD COLUMN IF NOT EXISTS review_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_reviewed_at text,
  ADD COLUMN IF NOT EXISTS next_review_at text;

CREATE INDEX IF NOT EXISTS idx_user_vocab_history_user_time
  ON public.user_vocab_history (user_id, searched_at DESC);

ALTER TABLE public.user_vocab_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vocab_history_select_own_or_admin" ON public.user_vocab_history;
CREATE POLICY "vocab_history_select_own_or_admin"
  ON public.user_vocab_history
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "vocab_history_insert_own" ON public.user_vocab_history;
CREATE POLICY "vocab_history_insert_own"
  ON public.user_vocab_history
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "vocab_history_update_own" ON public.user_vocab_history;
CREATE POLICY "vocab_history_update_own"
  ON public.user_vocab_history
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "vocab_history_delete_own" ON public.user_vocab_history;
CREATE POLICY "vocab_history_delete_own"
  ON public.user_vocab_history
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- 3. TABEL PROGRES LATIHAN, SPEAKING PREP & STREAK PER AKUN
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_practice_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  levels jsonb NOT NULL DEFAULT '{}'::jsonb,
  prep jsonb NOT NULL DEFAULT '{}'::jsonb,
  streak integer NOT NULL DEFAULT 0,
  last_active_date text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_practice_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "practice_progress_select_own_or_admin" ON public.user_practice_progress;
CREATE POLICY "practice_progress_select_own_or_admin"
  ON public.user_practice_progress
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "practice_progress_insert_own" ON public.user_practice_progress;
CREATE POLICY "practice_progress_insert_own"
  ON public.user_practice_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "practice_progress_update_own" ON public.user_practice_progress;
CREATE POLICY "practice_progress_update_own"
  ON public.user_practice_progress
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 3B. TABEL STATUS BELAJAR TAMBAHAN (FAVORIT, MASTERY SRS, & CHAT KAK MAYA)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_learning_state (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  favorites jsonb NOT NULL DEFAULT '[]'::jsonb,
  mastery jsonb NOT NULL DEFAULT '{}'::jsonb,
  chat_sessions jsonb NOT NULL DEFAULT '{}'::jsonb,
  drawer_chats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_learning_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "learning_state_select_own_or_admin" ON public.user_learning_state;
CREATE POLICY "learning_state_select_own_or_admin"
  ON public.user_learning_state
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "learning_state_insert_own" ON public.user_learning_state;
CREATE POLICY "learning_state_insert_own"
  ON public.user_learning_state
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "learning_state_update_own" ON public.user_learning_state;
CREATE POLICY "learning_state_update_own"
  ON public.user_learning_state
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 4. PENGAMANAN RLS TABEL GLOBAL vocab_bank (Jika tabelnya sudah ada)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'vocab_bank'
  ) THEN
    ALTER TABLE public.vocab_bank ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "vocab_bank_public_read" ON public.vocab_bank;
    CREATE POLICY "vocab_bank_public_read"
      ON public.vocab_bank
      FOR SELECT
      TO anon, authenticated
      USING (true);

    DROP POLICY IF EXISTS "vocab_bank_insert_all" ON public.vocab_bank;
    CREATE POLICY "vocab_bank_insert_all"
      ON public.vocab_bank
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        length(trim(coalesce(word, ''))) BETWEEN 1 AND 120
        AND length(trim(coalesce(arti, ''))) BETWEEN 1 AND 1000
      );

    DROP POLICY IF EXISTS "vocab_bank_admin_update" ON public.vocab_bank;
    CREATE POLICY "vocab_bank_admin_update"
      ON public.vocab_bank
      FOR UPDATE
      TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());

    DROP POLICY IF EXISTS "vocab_bank_admin_delete" ON public.vocab_bank;
    CREATE POLICY "vocab_bank_admin_delete"
      ON public.vocab_bank
      FOR DELETE
      TO authenticated
      USING (public.is_admin());
  END IF;
END $$;

-- RPC aman untuk menambah search_count oleh pengguna non-admin tanpa membuka UPDATE tabel penuh
CREATE OR REPLACE FUNCTION public.increment_vocab_search_count(target_word text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.vocab_bank
  SET search_count = COALESCE(search_count, 0) + 1,
      updated_at = now()
  WHERE lower(word) = lower(trim(target_word));
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_vocab_search_count(text) TO anon, authenticated;

-- ============================================================================
-- CARA MENJADIKAN AKUN "mahli" SEBAGAI DEVELOPER (DAN/ATAU AKUN LAIN SEBAGAI ADMIN):
-- Jalankan query berikut di Supabase Dashboard -> SQL Editor (bersifat idempoten):
-- Memastikan akun mahli (yang sudah ada di auth.users / profiles) tercatat sebagai 'developer'.
-- ============================================================================
INSERT INTO public.profiles (id, email, display_name, role)
SELECT
  u.id,
  u.email,
  COALESCE(
    NULLIF(u.raw_user_meta_data->>'display_name', ''),
    NULLIF(u.raw_user_meta_data->>'full_name', ''),
    NULLIF(u.raw_user_meta_data->>'name', ''),
    split_part(COALESCE(u.email, 'mahli'), '@', 1)
  ),
  'developer'
FROM auth.users u
WHERE lower(COALESCE(u.email, '')) LIKE '%mahli%'
   OR lower(COALESCE(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')) LIKE '%mahli%'
ON CONFLICT (id) DO UPDATE
SET
  role = 'developer',
  updated_at = now();

UPDATE public.profiles
SET role = 'developer', updated_at = now()
WHERE lower(COALESCE(email, '')) LIKE '%mahli%'
   OR lower(COALESCE(display_name, '')) LIKE '%mahli%';

-- Setelah dijalankan, refresh web Ranglish lalu login dengan akun mahli:
-- Badge "Developer" & tab "Dev Console" langsung aktif di Sidebar.
-- ============================================================================
