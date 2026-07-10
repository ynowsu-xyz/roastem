
-- =========================================================
-- ROAST EM — initial schema
-- =========================================================

-- ---------- Roles enum + user_roles table (moderation-ready) ----------
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security-definer role check (avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ---------- Profiles ----------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  avatar_color TEXT NOT NULL DEFAULT '#FF4D00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT username_format CHECK (username ~ '^[a-zA-Z0-9_]{3,24}$')
);

GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are viewable by everyone"
  ON public.profiles FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Auto-create a profile on signup. Username derived from metadata or email.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
  suffix INT := 0;
  colors TEXT[] := ARRAY['#FF4D00','#9B59B6','#2ECC71','#3498DB','#E74C3C','#F39C12'];
BEGIN
  -- Prefer metadata.username, else email local-part, else random
  base_username := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'username', ''),
    regexp_replace(split_part(NEW.email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'),
    'user'
  );
  -- Trim to fit constraint
  base_username := substring(base_username FROM 1 FOR 20);
  IF length(base_username) < 3 THEN
    base_username := base_username || substring(replace(NEW.id::text, '-', '') FROM 1 FOR (3 - length(base_username)));
  END IF;
  final_username := base_username;

  -- Uniqueness loop
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username) LOOP
    suffix := suffix + 1;
    final_username := substring(base_username FROM 1 FOR 20) || suffix::text;
  END LOOP;

  INSERT INTO public.profiles (id, username, avatar_color)
  VALUES (
    NEW.id,
    final_username,
    colors[1 + (abs(hashtext(NEW.id::text)) % array_length(colors, 1))]
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------- Roasts ----------
CREATE TABLE public.roasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_text TEXT NOT NULL CHECK (char_length(target_text) BETWEEN 1 AND 60),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 10 AND 280),
  is_anon BOOLEAN NOT NULL DEFAULT false,
  persona TEXT CHECK (persona IS NULL OR char_length(persona) BETWEEN 1 AND 40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX roasts_created_at_idx ON public.roasts (created_at DESC);
CREATE INDEX roasts_author_idx ON public.roasts (author_id);

GRANT SELECT ON public.roasts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.roasts TO authenticated;
GRANT ALL ON public.roasts TO service_role;
ALTER TABLE public.roasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Roasts are viewable by everyone"
  ON public.roasts FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert their own roasts"
  ON public.roasts FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Users can delete their own roasts"
  ON public.roasts FOR DELETE
  TO authenticated
  USING (author_id = auth.uid());

CREATE POLICY "Moderators can delete any roast"
  ON public.roasts FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'moderator') OR public.has_role(auth.uid(), 'admin'));

-- ---------- Reactions ----------
CREATE TYPE public.reaction_type AS ENUM ('fire', 'skull');

CREATE TABLE public.reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roast_id UUID NOT NULL REFERENCES public.roasts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type public.reaction_type NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (roast_id, user_id)
);

CREATE INDEX reactions_roast_idx ON public.reactions (roast_id);

GRANT SELECT ON public.reactions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.reactions TO authenticated;
GRANT ALL ON public.reactions TO service_role;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reactions are viewable by everyone"
  ON public.reactions FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert their own reactions"
  ON public.reactions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own reactions"
  ON public.reactions FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own reactions"
  ON public.reactions FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ---------- Counter roasts ----------
CREATE TABLE public.counter_roasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roast_id UUID NOT NULL REFERENCES public.roasts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 280),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX counter_roasts_roast_idx ON public.counter_roasts (roast_id);

GRANT SELECT ON public.counter_roasts TO anon, authenticated;
GRANT INSERT, DELETE ON public.counter_roasts TO authenticated;
GRANT ALL ON public.counter_roasts TO service_role;
ALTER TABLE public.counter_roasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Counter roasts are viewable by everyone"
  ON public.counter_roasts FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert their own counter roasts"
  ON public.counter_roasts FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Users can delete their own counter roasts"
  ON public.counter_roasts FOR DELETE
  TO authenticated
  USING (author_id = auth.uid());

CREATE POLICY "Moderators can delete any counter roast"
  ON public.counter_roasts FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'moderator') OR public.has_role(auth.uid(), 'admin'));
