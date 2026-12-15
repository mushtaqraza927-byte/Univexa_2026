-- ============================================================================
-- UNIVEXA — 001 INITIAL SCHEMA, CONSTRAINTS, INDEXES & TRIGGERS
-- Target: Supabase PostgreSQL 15+
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- SHARED UTILITY FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.normalize_college_key(raw_name TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(lower(trim(coalesce(raw_name, ''))), '[^a-z0-9]+', '', 'g');
$$;

-- ============================================================================
-- A. AUTHENTICATION, PROFILES, COLLEGES & AUTHORIZATION LISTS
-- ============================================================================

-- 1. profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'college', 'staff', 'admin')),
  account_status TEXT NOT NULL DEFAULT 'Active' CHECK (account_status IN ('Active', 'Suspended', 'Pending')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email_lower ON public.profiles(lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(account_status);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. colleges (multi-college tenant registry)
CREATE TABLE IF NOT EXISTS public.colleges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_name TEXT NOT NULL,
  normalized_name TEXT GENERATED ALWAYS AS (public.normalize_college_key(college_name)) STORED,
  aishe_code TEXT NOT NULL DEFAULT 'AISHE-PENDING',
  official_email TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT 'India',
  accreditation TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  placement_email TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  departments TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  verification_status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (verification_status IN ('Pending', 'Approved', 'Rejected', 'Suspended')),
  verification_documents JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_colleges_official_email_unique ON public.colleges(lower(official_email));
CREATE INDEX IF NOT EXISTS idx_colleges_aishe_upper ON public.colleges(upper(aishe_code));
CREATE INDEX IF NOT EXISTS idx_colleges_norm_name ON public.colleges(normalized_name);
CREATE INDEX IF NOT EXISTS idx_colleges_status ON public.colleges(verification_status);

DROP TRIGGER IF EXISTS trg_colleges_updated_at ON public.colleges;
CREATE TRIGGER trg_colleges_updated_at
  BEFORE UPDATE ON public.colleges
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. college_memberships (multi-tenant membership & approval)
CREATE TABLE IF NOT EXISTS public.college_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  membership_type TEXT NOT NULL CHECK (membership_type IN ('student', 'staff', 'college_admin')),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Pending', 'Active', 'Suspended', 'Rejected')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, college_id)
);

CREATE INDEX IF NOT EXISTS idx_college_memberships_user ON public.college_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_college_memberships_college ON public.college_memberships(college_id, status);

-- 4. student_profiles
CREATE TABLE IF NOT EXISTS public.student_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  college_name TEXT NOT NULL DEFAULT '',
  roll_number TEXT NOT NULL DEFAULT '',
  branch TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL DEFAULT '',
  cgpa TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  preferences JSONB NOT NULL DEFAULT '{"allowTeamInvites": true, "placementReminders": true, "showSkillsOnCommunity": true}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_profiles_college ON public.student_profiles(college_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_roll ON public.student_profiles(upper(roll_number));

DROP TRIGGER IF EXISTS trg_student_profiles_updated_at ON public.student_profiles;
CREATE TRIGGER trg_student_profiles_updated_at
  BEFORE UPDATE ON public.student_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. staff_profiles
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  college_name TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  designation TEXT NOT NULL DEFAULT 'Faculty',
  preferences JSONB NOT NULL DEFAULT '{"autoNotifyClasses": true, "careerPilotSummaries": true, "weeklyDigest": true}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_profiles_college ON public.staff_profiles(college_id);

DROP TRIGGER IF EXISTS trg_staff_profiles_updated_at ON public.staff_profiles;
CREATE TRIGGER trg_staff_profiles_updated_at
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. authorized_students (institution allowlist / CSV bulk upload)
CREATE TABLE IF NOT EXISTS public.authorized_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  roll_no TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT 'CSE',
  semester TEXT NOT NULL DEFAULT 'Semester 1',
  section TEXT NOT NULL DEFAULT 'A',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_authorized_students_college_roll
  ON public.authorized_students(college_id, upper(roll_no));
CREATE INDEX IF NOT EXISTS idx_authorized_students_email_lower
  ON public.authorized_students(lower(email)) WHERE email <> '';

DROP TRIGGER IF EXISTS trg_authorized_students_updated_at ON public.authorized_students;
CREATE TRIGGER trg_authorized_students_updated_at
  BEFORE UPDATE ON public.authorized_students
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. authorized_staff (institution allowlist / CSV bulk upload)
CREATE TABLE IF NOT EXISTS public.authorized_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'General',
  designation TEXT NOT NULL DEFAULT 'Faculty',
  assigned_classes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_authorized_staff_college_email
  ON public.authorized_staff(college_id, lower(email));

DROP TRIGGER IF EXISTS trg_authorized_staff_updated_at ON public.authorized_staff;
CREATE TRIGGER trg_authorized_staff_updated_at
  BEFORE UPDATE ON public.authorized_staff
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. student_skills
CREATE TABLE IF NOT EXISTS public.student_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'Intermediate' CHECK (level IN ('Beginner', 'Intermediate', 'Advanced')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_skills_user_name
  ON public.student_skills(user_id, lower(skill_name));

-- 9. career_goals
CREATE TABLE IF NOT EXISTS public.career_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_company TEXT NOT NULL DEFAULT 'Tech Product Teams',
  timeline TEXT NOT NULL DEFAULT '2026',
  progress INTEGER NOT NULL DEFAULT 25 CHECK (progress >= 0 AND progress <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_goals_user ON public.career_goals(user_id);

DROP TRIGGER IF EXISTS trg_career_goals_updated_at ON public.career_goals;
CREATE TRIGGER trg_career_goals_updated_at
  BEFORE UPDATE ON public.career_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- B. STUDY MATERIALS
-- ============================================================================

-- 10. study_materials
CREATE TABLE IF NOT EXISTS public.study_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  semester TEXT NOT NULL DEFAULT 'Semester 1',
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  college_name TEXT NOT NULL DEFAULT '',
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL CHECK (author_role IN ('Student', 'Staff', 'College')),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('PDF Notes', 'Question Bank', 'Lab Manual', 'Syllabus Copy')),
  file_path TEXT,
  file_name TEXT,
  file_size BIGINT,
  mime_type TEXT,
  description TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  downloads INTEGER NOT NULL DEFAULT 0 CHECK (downloads >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_study_materials_subject ON public.study_materials(lower(subject));
CREATE INDEX IF NOT EXISTS idx_study_materials_semester ON public.study_materials(semester);
CREATE INDEX IF NOT EXISTS idx_study_materials_college ON public.study_materials(college_id);
CREATE INDEX IF NOT EXISTS idx_study_materials_approval ON public.study_materials(approval_status, created_at DESC);

DROP TRIGGER IF EXISTS trg_study_materials_updated_at ON public.study_materials;
CREATE TRIGGER trg_study_materials_updated_at
  BEFORE UPDATE ON public.study_materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. material_bookmarks
CREATE TABLE IF NOT EXISTS public.material_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.study_materials(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (material_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_material_bookmarks_user ON public.material_bookmarks(user_id);

-- 12. material_downloads
CREATE TABLE IF NOT EXISTS public.material_downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.study_materials(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_material_downloads_material ON public.material_downloads(material_id);

CREATE OR REPLACE FUNCTION public.increment_material_downloads()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.study_materials
  SET downloads = downloads + 1
  WHERE id = NEW.material_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_material_downloads_inc ON public.material_downloads;
CREATE TRIGGER trg_material_downloads_inc
  AFTER INSERT ON public.material_downloads
  FOR EACH ROW EXECUTE FUNCTION public.increment_material_downloads();

-- ============================================================================
-- C. COMMUNITY MODULE
-- ============================================================================

-- 13. community_groups
CREATE TABLE IF NOT EXISTS public.community_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  description TEXT NOT NULL DEFAULT '',
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL,
  owner_email TEXT NOT NULL DEFAULT '',
  members_count INTEGER NOT NULL DEFAULT 1 CHECK (members_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_groups_owner ON public.community_groups(owner_id);
CREATE INDEX IF NOT EXISTS idx_community_groups_category ON public.community_groups(category);

DROP TRIGGER IF EXISTS trg_community_groups_updated_at ON public.community_groups;
CREATE TRIGGER trg_community_groups_updated_at
  BEFORE UPDATE ON public.community_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. community_members
CREATE TABLE IF NOT EXISTS public.community_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (community_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_members_user ON public.community_members(user_id);

CREATE OR REPLACE FUNCTION public.sync_community_members_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_id UUID;
BEGIN
  target_id := COALESCE(NEW.community_id, OLD.community_id);
  UPDATE public.community_groups
  SET members_count = (SELECT COUNT(*) FROM public.community_members WHERE community_id = target_id)
  WHERE id = target_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_community_members_count ON public.community_members;
CREATE TRIGGER trg_community_members_count
  AFTER INSERT OR DELETE ON public.community_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_community_members_count();

-- 15. community_join_requests
CREATE TABLE IF NOT EXISTS public.community_join_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  applicant_name TEXT NOT NULL,
  applicant_email TEXT NOT NULL,
  applicant_college TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_community_join_pending_unique
  ON public.community_join_requests(community_id, applicant_id)
  WHERE status = 'Pending';
CREATE INDEX IF NOT EXISTS idx_community_join_requests_comm ON public.community_join_requests(community_id, status);

-- 16. community_posts
CREATE TABLE IF NOT EXISTS public.community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID REFERENCES public.community_groups(id) ON DELETE SET NULL,
  community_name TEXT,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_email TEXT NOT NULL DEFAULT '',
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  college_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General Discussion'
    CHECK (category IN ('General Discussion', 'Colleges', 'Projects', 'Discussions')),
  content TEXT NOT NULL,
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  image_path TEXT,
  image_url TEXT,
  likes_count INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  shares_count INTEGER NOT NULL DEFAULT 0 CHECK (shares_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_posts_created ON public.community_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_posts_category ON public.community_posts(category);
CREATE INDEX IF NOT EXISTS idx_community_posts_community ON public.community_posts(community_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_tags ON public.community_posts USING GIN(tags);

DROP TRIGGER IF EXISTS trg_community_posts_updated_at ON public.community_posts;
CREATE TRIGGER trg_community_posts_updated_at
  BEFORE UPDATE ON public.community_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 17. community_comments
CREATE TABLE IF NOT EXISTS public.community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_email TEXT NOT NULL DEFAULT '',
  college_name TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_comments_post ON public.community_comments(post_id, created_at ASC);

-- 18. community_post_likes (per-user record)
CREATE TABLE IF NOT EXISTS public.community_post_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_post_likes_user ON public.community_post_likes(user_id);

CREATE OR REPLACE FUNCTION public.sync_post_likes_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_post_id UUID;
BEGIN
  target_post_id := COALESCE(NEW.post_id, OLD.post_id);
  UPDATE public.community_posts
  SET likes_count = (SELECT COUNT(*) FROM public.community_post_likes WHERE post_id = target_post_id)
  WHERE id = target_post_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_community_post_likes_count ON public.community_post_likes;
CREATE TRIGGER trg_community_post_likes_count
  AFTER INSERT OR DELETE ON public.community_post_likes
  FOR EACH ROW EXECUTE FUNCTION public.sync_post_likes_count();

-- 19. community_reports
CREATE TABLE IF NOT EXISTS public.community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('Post', 'Study Resource', 'Comment')),
  target_id UUID,
  title TEXT NOT NULL,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reporter_name TEXT NOT NULL DEFAULT 'Anonymous',
  reason TEXT NOT NULL,
  target_author TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Dismissed', 'Removed')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_reports_status ON public.community_reports(status, created_at DESC);

-- ============================================================================
-- D. PROJECTS AND TEAMS
-- ============================================================================

-- 20. projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  domain TEXT NOT NULL DEFAULT 'Software Engineering',
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lead_name TEXT NOT NULL,
  owner_email TEXT NOT NULL DEFAULT '',
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  college_name TEXT NOT NULL DEFAULT '',
  looking_for TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  tech_stack TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  timeline TEXT NOT NULL DEFAULT '8 Weeks',
  maximum_members INTEGER NOT NULL DEFAULT 4 CHECK (maximum_members >= 1 AND maximum_members <= 50),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_owner ON public.projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_status_created ON public.projects(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_domain ON public.projects(domain);

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 21. project_members
CREATE TABLE IF NOT EXISTS public.project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_name TEXT NOT NULL,
  member_email TEXT NOT NULL DEFAULT '',
  college_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Contributor',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_project_members_user ON public.project_members(user_id);

-- Enforce project capacity & Active status atomically at DB level
CREATE OR REPLACE FUNCTION public.enforce_project_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max INTEGER;
  v_status TEXT;
  v_count INTEGER;
BEGIN
  SELECT maximum_members, status
  INTO v_max, v_status
  FROM public.projects
  WHERE id = NEW.project_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project not found';
  END IF;

  IF v_status <> 'Active' THEN
    RAISE EXCEPTION 'Cannot join a completed project';
  END IF;

  SELECT COUNT(*) INTO v_count
  FROM public.project_members
  WHERE project_id = NEW.project_id;

  IF v_count >= v_max THEN
    RAISE EXCEPTION 'Project team is already at full capacity (%/% members)', v_count, v_max;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_project_capacity ON public.project_members;
CREATE TRIGGER trg_enforce_project_capacity
  BEFORE INSERT ON public.project_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_project_capacity();

-- 22. project_join_requests
CREATE TABLE IF NOT EXISTS public.project_join_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  applicant_name TEXT NOT NULL,
  applicant_email TEXT NOT NULL,
  applicant_college TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  relevant_skills TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_project_join_pending_unique
  ON public.project_join_requests(project_id, applicant_id)
  WHERE status = 'Pending';
CREATE INDEX IF NOT EXISTS idx_project_join_requests_proj ON public.project_join_requests(project_id, status);

-- ============================================================================
-- E. EVENTS AND HACKATHONS
-- ============================================================================

-- 23. events
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  organizer TEXT NOT NULL,
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('Hackathon', 'Webinar', 'Workshop', 'College Fest', 'Tech Talk')),
  event_date TEXT NOT NULL DEFAULT 'TBD',
  mode TEXT NOT NULL DEFAULT 'Campus / Hybrid',
  capacity INTEGER NOT NULL DEFAULT 100 CHECK (capacity >= 1),
  registrations_count INTEGER NOT NULL DEFAULT 0 CHECK (registrations_count >= 0),
  prize_or_outcome TEXT NOT NULL DEFAULT 'Participation Certificate',
  form_link TEXT,
  image_path TEXT,
  image_url TEXT,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_college ON public.events(college_id);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON public.events(created_at DESC);

DROP TRIGGER IF EXISTS trg_events_updated_at ON public.events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 24. event_registrations
CREATE TABLE IF NOT EXISTS public.event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_registrations_user ON public.event_registrations(user_id);

CREATE OR REPLACE FUNCTION public.enforce_and_sync_event_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_capacity INTEGER;
  v_reg_count INTEGER;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT capacity, registrations_count
    INTO v_capacity, v_reg_count
    FROM public.events
    WHERE id = NEW.event_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Event not found';
    END IF;

    IF v_reg_count >= v_capacity THEN
      RAISE EXCEPTION 'Event registration capacity (%) reached', v_capacity;
    END IF;

    UPDATE public.events
    SET registrations_count = registrations_count + 1
    WHERE id = NEW.event_id;

    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.events
    SET registrations_count = GREATEST(0, registrations_count - 1)
    WHERE id = OLD.event_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_event_registrations_capacity ON public.event_registrations;
CREATE TRIGGER trg_event_registrations_capacity
  BEFORE INSERT OR DELETE ON public.event_registrations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_and_sync_event_capacity();

-- ============================================================================
-- F. INTERNSHIPS AND PLACEMENTS
-- ============================================================================

-- 25. placement_opportunities
CREATE TABLE IF NOT EXISTS public.placement_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  company TEXT NOT NULL,
  role TEXT NOT NULL,
  opportunity_type TEXT NOT NULL CHECK (opportunity_type IN ('Internship', 'Full-Time Placement')),
  location TEXT NOT NULL DEFAULT 'Remote / Hybrid',
  stipend_or_ctc TEXT NOT NULL DEFAULT 'Competitive',
  deadline TEXT NOT NULL DEFAULT 'Open',
  min_cgpa TEXT NOT NULL DEFAULT '0.0',
  required_skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  external_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_placements_verified ON public.placement_opportunities(verified, created_at DESC);

DROP TRIGGER IF EXISTS trg_placements_updated_at ON public.placement_opportunities;
CREATE TRIGGER trg_placements_updated_at
  BEFORE UPDATE ON public.placement_opportunities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 26. placement_applications
CREATE TABLE IF NOT EXISTS public.placement_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID NOT NULL REFERENCES public.placement_opportunities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'Applied' CHECK (status IN ('Applied', 'Shortlisted', 'Rejected', 'Selected')),
  resume_path TEXT,
  notes TEXT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (opportunity_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_placement_applications_user ON public.placement_applications(user_id);

-- ============================================================================
-- G. ANNOUNCEMENTS
-- ============================================================================

-- 27. college_announcements
CREATE TABLE IF NOT EXISTS public.college_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  college_name TEXT NOT NULL,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General' CHECK (category IN ('General', 'Placements', 'Workshops', 'Academics')),
  summary TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_announcements_college ON public.college_announcements(college_id, published_at DESC);

-- ============================================================================
-- H. STAFF CLASS AND STUDENT TRACKING
-- ============================================================================

-- 28. class_student_records
CREATE TABLE IF NOT EXISTS public.class_student_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  student_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  roll_no TEXT NOT NULL,
  name TEXT NOT NULL,
  class_section TEXT NOT NULL DEFAULT 'Section A',
  attendance_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (attendance_pct >= 0 AND attendance_pct <= 100),
  cgpa NUMERIC(4,2) NOT NULL DEFAULT 0 CHECK (cgpa >= 0 AND cgpa <= 10),
  assignments_done INTEGER NOT NULL DEFAULT 0,
  assignments_total INTEGER NOT NULL DEFAULT 0,
  career_readiness_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  hackathons_joined INTEGER NOT NULL DEFAULT 0,
  skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_class_student_records_college_roll
  ON public.class_student_records(college_id, upper(roll_no));
CREATE INDEX IF NOT EXISTS idx_class_student_records_section ON public.class_student_records(college_id, class_section);

DROP TRIGGER IF EXISTS trg_class_student_records_updated_at ON public.class_student_records;
CREATE TRIGGER trg_class_student_records_updated_at
  BEFORE UPDATE ON public.class_student_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 29. staff_class_assignments
CREATE TABLE IF NOT EXISTS public.staff_class_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  staff_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_section TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (college_id, staff_user_id, class_section)
);

-- 30. mentor_notes (strictly private to staff & college governance of same college)
CREATE TABLE IF NOT EXISTS public.mentor_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  staff_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_student_record_id UUID REFERENCES public.class_student_records(id) ON DELETE CASCADE,
  student_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mentor_notes_college ON public.mentor_notes(college_id, staff_user_id);

DROP TRIGGER IF EXISTS trg_mentor_notes_updated_at ON public.mentor_notes;
CREATE TRIGGER trg_mentor_notes_updated_at
  BEFORE UPDATE ON public.mentor_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- I. ADMIN GOVERNANCE, NOTIFICATIONS & SYSTEM OPERATIONS
-- ============================================================================

-- 31. college_verification_requests
CREATE TABLE IF NOT EXISTS public.college_verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  aishe_code TEXT NOT NULL,
  official_email TEXT NOT NULL,
  document_paths TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_college_verif_req_status ON public.college_verification_requests(status, created_at DESC);

-- 32. platform_activity_logs
CREATE TABLE IF NOT EXISTS public.platform_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT,
  event TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.platform_activity_logs(created_at DESC);

-- 33. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  link_tab TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- 34. moderation_reports
CREATE TABLE IF NOT EXISTS public.moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_report_id UUID REFERENCES public.community_reports(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Post', 'Study Resource', 'Comment')),
  target_id UUID,
  reported_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reported_by_name TEXT NOT NULL DEFAULT 'Anonymous',
  reason TEXT NOT NULL,
  target_author TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Dismissed', 'Removed')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_moderation_reports_status ON public.moderation_reports(status, created_at DESC);

-- 35. suspicious_opportunities
CREATE TABLE IF NOT EXISTS public.suspicious_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Community Submission',
  flag_reason TEXT NOT NULL,
  external_url TEXT NOT NULL DEFAULT 'Not provided',
  risk_level TEXT NOT NULL DEFAULT 'High' CHECK (risk_level IN ('High', 'Medium')),
  status TEXT NOT NULL DEFAULT 'Under Review' CHECK (status IN ('Under Review', 'Verified Safe', 'Taken Down')),
  reported_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reported_by_label TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_suspicious_opps_status ON public.suspicious_opportunities(status, created_at DESC);

-- 36. platform_settings (singleton config row id=1)
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  auto_verify_aishe BOOLEAN NOT NULL DEFAULT TRUE,
  require_staff_approval_for_resources BOOLEAN NOT NULL DEFAULT TRUE,
  allow_cross_college_direct_messages BOOLEAN NOT NULL DEFAULT TRUE,
  max_upload_size_mb INTEGER NOT NULL DEFAULT 25 CHECK (max_upload_size_mb >= 1 AND max_upload_size_mb <= 200),
  moderation_sensitivity TEXT NOT NULL DEFAULT 'Strict' CHECK (moderation_sensitivity IN ('Standard', 'Strict')),
  maintenance_banner TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- J. CARERPILOT AI PERSISTENCE & CONTACT INQUIRIES
-- ============================================================================

-- 37. career_pilot_sessions
CREATE TABLE IF NOT EXISTS public.career_pilot_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_track TEXT NOT NULL DEFAULT 'Full-Stack Software Engineer',
  role_mode TEXT NOT NULL DEFAULT 'strategist' CHECK (role_mode IN ('strategist', 'interviewer', 'fast')),
  resume_text TEXT NOT NULL DEFAULT '',
  resume_file_path TEXT,
  roadmap_completed_steps TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_career_pilot_sessions_user ON public.career_pilot_sessions(user_id);

DROP TRIGGER IF EXISTS trg_career_pilot_sessions_updated_at ON public.career_pilot_sessions;
CREATE TRIGGER trg_career_pilot_sessions_updated_at
  BEFORE UPDATE ON public.career_pilot_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 38. career_pilot_messages
CREATE TABLE IF NOT EXISTS public.career_pilot_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.career_pilot_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant')),
  body TEXT NOT NULL,
  role_mode TEXT NOT NULL DEFAULT 'strategist',
  model_used TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_pilot_messages_session ON public.career_pilot_messages(session_id, created_at ASC);

-- 39. contact_inquiries (HomePage Contact modal)
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  college_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Reviewed', 'Resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- K. AUTH USER SYNC TRIGGER (AUTO-PROVISION PROFILE ON SUPABASE SIGNUP)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role TEXT;
  v_safe_role TEXT;
  v_name TEXT;
BEGIN
  v_requested_role := COALESCE(NEW.raw_user_meta_data ->> 'requested_role', 'student');
  -- Never allow self-assigning 'admin' from public auth metadata
  IF v_requested_role IN ('student', 'college', 'staff') THEN
    v_safe_role := v_requested_role;
  ELSE
    v_safe_role := 'student';
  END IF;

  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, ''), '@', 1)
  );

  INSERT INTO public.profiles (id, full_name, email, role, account_status, avatar_url)
  VALUES (
    NEW.id,
    v_name,
    lower(COALESCE(NEW.email, '')),
    v_safe_role,
    'Active',
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    full_name = CASE WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END,
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- L. REALTIME PUBLICATION CONFIGURATION
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
  realtime_tables TEXT[] := ARRAY[
    'community_posts',
    'community_comments',
    'community_post_likes',
    'community_join_requests',
    'project_join_requests',
    'project_members',
    'events',
    'event_registrations',
    'notifications',
    'college_announcements'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY realtime_tables LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END;
$$;
