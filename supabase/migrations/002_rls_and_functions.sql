-- ============================================================================
-- UNIVEXA — 002 ROW LEVEL SECURITY (RLS) & HELPER FUNCTIONS
-- Multi-college tenant isolation + strict role-based access control
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SECURITY DEFINER HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_active_account()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT account_status = 'Active' FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role = 'admin' AND account_status = 'Active' FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.user_college_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT college_id FROM public.college_memberships
     WHERE user_id = auth.uid() AND status = 'Active'
     ORDER BY approved_at DESC NULLS LAST, created_at DESC LIMIT 1),
    (SELECT college_id FROM public.student_profiles WHERE user_id = auth.uid()),
    (SELECT college_id FROM public.staff_profiles WHERE user_id = auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_college_member(target_college_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_college_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.college_memberships
    WHERE user_id = auth.uid()
      AND college_id = target_college_id
      AND status = 'Active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_of_college(target_college_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_college_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.college_memberships cm ON cm.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.role IN ('staff', 'college')
      AND p.account_status = 'Active'
      AND cm.college_id = target_college_id
      AND cm.status = 'Active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_college_admin_of(target_college_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_college_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.college_memberships cm ON cm.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.role = 'college'
      AND p.account_status = 'Active'
      AND cm.college_id = target_college_id
      AND cm.membership_type = 'college_admin'
      AND cm.status = 'Active'
  );
$$;

-- Prevent privilege escalation on profiles if updated directly via Supabase client
CREATE OR REPLACE FUNCTION public.guard_profile_privilege_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow server/service_role (auth.uid() IS NULL) or admin
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only platform administrators can change user roles';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Only platform administrators can change account status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_privilege_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_privilege_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privilege_columns();

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authorized_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authorized_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.placement_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_student_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_class_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suspicious_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_pilot_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_pilot_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- 1. profiles
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR account_status = 'Active' OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- 2. colleges
DROP POLICY IF EXISTS "colleges_select_approved_or_member_or_admin" ON public.colleges;
CREATE POLICY "colleges_select_approved_or_member_or_admin" ON public.colleges
  FOR SELECT TO authenticated
  USING (
    verification_status = 'Approved'
    OR created_by = auth.uid()
    OR public.is_approved_college_member(id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "colleges_insert_authenticated" ON public.colleges;
CREATE POLICY "colleges_insert_authenticated" ON public.colleges
  FOR INSERT TO authenticated
  WITH CHECK (public.is_active_account());

DROP POLICY IF EXISTS "colleges_update_college_admin_or_admin" ON public.colleges;
CREATE POLICY "colleges_update_college_admin_or_admin" ON public.colleges
  FOR UPDATE TO authenticated
  USING (public.is_college_admin_of(id) OR public.is_admin())
  WITH CHECK (public.is_college_admin_of(id) OR public.is_admin());

-- 3. college_memberships
DROP POLICY IF EXISTS "college_memberships_select" ON public.college_memberships;
CREATE POLICY "college_memberships_select" ON public.college_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_college_admin_of(college_id)
    OR public.is_staff_of_college(college_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "college_memberships_manage_admin_or_college" ON public.college_memberships;
CREATE POLICY "college_memberships_manage_admin_or_college" ON public.college_memberships
  FOR ALL TO authenticated
  USING (public.is_college_admin_of(college_id) OR public.is_admin())
  WITH CHECK (public.is_college_admin_of(college_id) OR public.is_admin());

-- 4. student_profiles
DROP POLICY IF EXISTS "student_profiles_select" ON public.student_profiles;
CREATE POLICY "student_profiles_select" ON public.student_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_staff_of_college(college_id)
    OR public.is_college_admin_of(college_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "student_profiles_upsert_own" ON public.student_profiles;
CREATE POLICY "student_profiles_upsert_own" ON public.student_profiles
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- 5. staff_profiles
DROP POLICY IF EXISTS "staff_profiles_select" ON public.staff_profiles;
CREATE POLICY "staff_profiles_select" ON public.staff_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_college_admin_of(college_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "staff_profiles_upsert_own" ON public.staff_profiles;
CREATE POLICY "staff_profiles_upsert_own" ON public.staff_profiles
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- 6. authorized_students
DROP POLICY IF EXISTS "authorized_students_select" ON public.authorized_students;
CREATE POLICY "authorized_students_select" ON public.authorized_students
  FOR SELECT TO authenticated
  USING (
    public.is_college_admin_of(college_id)
    OR public.is_staff_of_college(college_id)
    OR public.is_admin()
    OR lower(email) = lower(coalesce((SELECT email FROM public.profiles WHERE id = auth.uid()), ''))
  );

DROP POLICY IF EXISTS "authorized_students_manage" ON public.authorized_students;
CREATE POLICY "authorized_students_manage" ON public.authorized_students
  FOR ALL TO authenticated
  USING (public.is_college_admin_of(college_id) OR public.is_admin())
  WITH CHECK (public.is_college_admin_of(college_id) OR public.is_admin());

-- 7. authorized_staff
DROP POLICY IF EXISTS "authorized_staff_select" ON public.authorized_staff;
CREATE POLICY "authorized_staff_select" ON public.authorized_staff
  FOR SELECT TO authenticated
  USING (
    public.is_college_admin_of(college_id)
    OR public.is_admin()
    OR lower(email) = lower(coalesce((SELECT email FROM public.profiles WHERE id = auth.uid()), ''))
  );

DROP POLICY IF EXISTS "authorized_staff_manage" ON public.authorized_staff;
CREATE POLICY "authorized_staff_manage" ON public.authorized_staff
  FOR ALL TO authenticated
  USING (public.is_college_admin_of(college_id) OR public.is_admin())
  WITH CHECK (public.is_college_admin_of(college_id) OR public.is_admin());

-- 8. student_skills
DROP POLICY IF EXISTS "student_skills_select" ON public.student_skills;
CREATE POLICY "student_skills_select" ON public.student_skills
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "student_skills_manage_own" ON public.student_skills;
CREATE POLICY "student_skills_manage_own" ON public.student_skills
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- 9. career_goals
DROP POLICY IF EXISTS "career_goals_own" ON public.career_goals;
CREATE POLICY "career_goals_own" ON public.career_goals
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- 10. study_materials
DROP POLICY IF EXISTS "study_materials_select" ON public.study_materials;
CREATE POLICY "study_materials_select" ON public.study_materials
  FOR SELECT TO authenticated
  USING (
    approval_status = 'Approved'
    OR uploaded_by = auth.uid()
    OR public.is_staff_of_college(college_id)
    OR public.is_college_admin_of(college_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "study_materials_insert" ON public.study_materials;
CREATE POLICY "study_materials_insert" ON public.study_materials
  FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "study_materials_update" ON public.study_materials;
CREATE POLICY "study_materials_update" ON public.study_materials
  FOR UPDATE TO authenticated
  USING (
    uploaded_by = auth.uid()
    OR public.is_staff_of_college(college_id)
    OR public.is_college_admin_of(college_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "study_materials_delete" ON public.study_materials;
CREATE POLICY "study_materials_delete" ON public.study_materials
  FOR DELETE TO authenticated
  USING (
    uploaded_by = auth.uid()
    OR public.is_college_admin_of(college_id)
    OR public.is_admin()
  );

-- 11. material_bookmarks
DROP POLICY IF EXISTS "material_bookmarks_own" ON public.material_bookmarks;
CREATE POLICY "material_bookmarks_own" ON public.material_bookmarks
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 12. material_downloads
DROP POLICY IF EXISTS "material_downloads_insert_select" ON public.material_downloads;
CREATE POLICY "material_downloads_insert_select" ON public.material_downloads
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "material_downloads_insert_own" ON public.material_downloads;
CREATE POLICY "material_downloads_insert_own" ON public.material_downloads
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- 13. community_groups
DROP POLICY IF EXISTS "community_groups_select" ON public.community_groups;
CREATE POLICY "community_groups_select" ON public.community_groups
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "community_groups_insert" ON public.community_groups;
CREATE POLICY "community_groups_insert" ON public.community_groups
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "community_groups_delete" ON public.community_groups;
CREATE POLICY "community_groups_delete" ON public.community_groups
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());

-- 14. community_members
DROP POLICY IF EXISTS "community_members_select" ON public.community_members;
CREATE POLICY "community_members_select" ON public.community_members
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "community_members_insert_self_or_owner" ON public.community_members;
CREATE POLICY "community_members_insert_self_or_owner" ON public.community_members
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.community_groups g WHERE g.id = community_id AND g.owner_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "community_members_delete_self_or_owner" ON public.community_members;
CREATE POLICY "community_members_delete_self_or_owner" ON public.community_members
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.community_groups g WHERE g.id = community_id AND g.owner_id = auth.uid())
    OR public.is_admin()
  );

-- 15. community_join_requests
DROP POLICY IF EXISTS "community_join_requests_select" ON public.community_join_requests;
CREATE POLICY "community_join_requests_select" ON public.community_join_requests
  FOR SELECT TO authenticated
  USING (
    applicant_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.community_groups g WHERE g.id = community_id AND g.owner_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "community_join_requests_insert" ON public.community_join_requests;
CREATE POLICY "community_join_requests_insert" ON public.community_join_requests
  FOR INSERT TO authenticated
  WITH CHECK (applicant_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "community_join_requests_update" ON public.community_join_requests;
CREATE POLICY "community_join_requests_update" ON public.community_join_requests
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.community_groups g WHERE g.id = community_id AND g.owner_id = auth.uid())
    OR public.is_admin()
  );

-- 16. community_posts
DROP POLICY IF EXISTS "community_posts_select" ON public.community_posts;
CREATE POLICY "community_posts_select" ON public.community_posts
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "community_posts_insert" ON public.community_posts;
CREATE POLICY "community_posts_insert" ON public.community_posts
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "community_posts_update_delete" ON public.community_posts;
CREATE POLICY "community_posts_update_delete" ON public.community_posts
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "community_posts_delete" ON public.community_posts;
CREATE POLICY "community_posts_delete" ON public.community_posts
  FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_admin());

-- 17. community_comments
DROP POLICY IF EXISTS "community_comments_select" ON public.community_comments;
CREATE POLICY "community_comments_select" ON public.community_comments
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "community_comments_insert" ON public.community_comments;
CREATE POLICY "community_comments_insert" ON public.community_comments
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "community_comments_delete" ON public.community_comments;
CREATE POLICY "community_comments_delete" ON public.community_comments
  FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_admin());

-- 18. community_post_likes
DROP POLICY IF EXISTS "community_post_likes_select" ON public.community_post_likes;
CREATE POLICY "community_post_likes_select" ON public.community_post_likes
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "community_post_likes_manage_own" ON public.community_post_likes;
CREATE POLICY "community_post_likes_manage_own" ON public.community_post_likes
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 19. community_reports
DROP POLICY IF EXISTS "community_reports_insert" ON public.community_reports;
CREATE POLICY "community_reports_insert" ON public.community_reports
  FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "community_reports_select_admin_or_own" ON public.community_reports;
CREATE POLICY "community_reports_select_admin_or_own" ON public.community_reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "community_reports_update_admin" ON public.community_reports;
CREATE POLICY "community_reports_update_admin" ON public.community_reports
  FOR UPDATE TO authenticated
  USING (public.is_admin());

-- 20. projects
DROP POLICY IF EXISTS "projects_select" ON public.projects;
CREATE POLICY "projects_select" ON public.projects
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "projects_insert" ON public.projects;
CREATE POLICY "projects_insert" ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "projects_update_owner" ON public.projects;
CREATE POLICY "projects_update_owner" ON public.projects
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "projects_delete_owner" ON public.projects;
CREATE POLICY "projects_delete_owner" ON public.projects
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());

-- 21. project_members
DROP POLICY IF EXISTS "project_members_select" ON public.project_members;
CREATE POLICY "project_members_select" ON public.project_members
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "project_members_manage_owner" ON public.project_members;
CREATE POLICY "project_members_manage_owner" ON public.project_members
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.owner_id = auth.uid())
    OR user_id = auth.uid()
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.owner_id = auth.uid())
    OR public.is_admin()
  );

-- 22. project_join_requests
DROP POLICY IF EXISTS "project_join_requests_select" ON public.project_join_requests;
CREATE POLICY "project_join_requests_select" ON public.project_join_requests
  FOR SELECT TO authenticated
  USING (
    applicant_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.owner_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "project_join_requests_insert" ON public.project_join_requests;
CREATE POLICY "project_join_requests_insert" ON public.project_join_requests
  FOR INSERT TO authenticated
  WITH CHECK (applicant_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "project_join_requests_update" ON public.project_join_requests;
CREATE POLICY "project_join_requests_update" ON public.project_join_requests
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.owner_id = auth.uid())
    OR public.is_admin()
  );

-- 23. events
DROP POLICY IF EXISTS "events_select" ON public.events;
CREATE POLICY "events_select" ON public.events
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "events_insert_staff_college_admin" ON public.events;
CREATE POLICY "events_insert_staff_college_admin" ON public.events
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND public.current_user_role() IN ('college', 'staff', 'admin')
    AND public.is_active_account()
  );

DROP POLICY IF EXISTS "events_update_owner_or_admin" ON public.events;
CREATE POLICY "events_update_owner_or_admin" ON public.events
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid() OR public.is_college_admin_of(college_id) OR public.is_admin());

-- 24. event_registrations
DROP POLICY IF EXISTS "event_registrations_select" ON public.event_registrations;
CREATE POLICY "event_registrations_select" ON public.event_registrations
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_id
        AND (e.created_by = auth.uid() OR public.is_staff_of_college(e.college_id))
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "event_registrations_manage_own" ON public.event_registrations;
CREATE POLICY "event_registrations_manage_own" ON public.event_registrations
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

-- 25. placement_opportunities
DROP POLICY IF EXISTS "placements_select" ON public.placement_opportunities;
CREATE POLICY "placements_select" ON public.placement_opportunities
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "placements_manage_college_admin" ON public.placement_opportunities;
CREATE POLICY "placements_manage_college_admin" ON public.placement_opportunities
  FOR ALL TO authenticated
  USING (
    public.current_user_role() IN ('college', 'admin')
    OR created_by = auth.uid()
  )
  WITH CHECK (public.current_user_role() IN ('college', 'admin'));

-- 26. placement_applications
DROP POLICY IF EXISTS "placement_applications_select" ON public.placement_applications;
CREATE POLICY "placement_applications_select" ON public.placement_applications
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_role() IN ('college', 'admin')
  );

DROP POLICY IF EXISTS "placement_applications_insert_own" ON public.placement_applications;
CREATE POLICY "placement_applications_insert_own" ON public.placement_applications
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

-- 27. college_announcements (STRICT SAME-COLLEGE ISOLATION)
DROP POLICY IF EXISTS "announcements_select_same_college" ON public.college_announcements;
CREATE POLICY "announcements_select_same_college" ON public.college_announcements
  FOR SELECT TO authenticated
  USING (public.is_approved_college_member(college_id) OR public.is_admin());

DROP POLICY IF EXISTS "announcements_insert_college_or_staff" ON public.college_announcements;
CREATE POLICY "announcements_insert_college_or_staff" ON public.college_announcements
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (public.is_college_admin_of(college_id) OR public.is_staff_of_college(college_id) OR public.is_admin())
  );

-- 28. class_student_records (STRICTLY STAFF & COLLEGE GOVERNANCE OF SAME COLLEGE)
DROP POLICY IF EXISTS "class_student_records_select" ON public.class_student_records;
CREATE POLICY "class_student_records_select" ON public.class_student_records
  FOR SELECT TO authenticated
  USING (
    public.is_staff_of_college(college_id)
    OR public.is_college_admin_of(college_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "class_student_records_manage" ON public.class_student_records;
CREATE POLICY "class_student_records_manage" ON public.class_student_records
  FOR ALL TO authenticated
  USING (public.is_staff_of_college(college_id) OR public.is_college_admin_of(college_id) OR public.is_admin())
  WITH CHECK (public.is_staff_of_college(college_id) OR public.is_college_admin_of(college_id) OR public.is_admin());

-- 29. staff_class_assignments
DROP POLICY IF EXISTS "staff_class_assignments_select" ON public.staff_class_assignments;
CREATE POLICY "staff_class_assignments_select" ON public.staff_class_assignments
  FOR SELECT TO authenticated
  USING (
    staff_user_id = auth.uid()
    OR public.is_college_admin_of(college_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "staff_class_assignments_manage" ON public.staff_class_assignments;
CREATE POLICY "staff_class_assignments_manage" ON public.staff_class_assignments
  FOR ALL TO authenticated
  USING (public.is_college_admin_of(college_id) OR public.is_admin())
  WITH CHECK (public.is_college_admin_of(college_id) OR public.is_admin());

-- 30. mentor_notes (STRICTLY STAFF OF SAME COLLEGE & ADMIN — NEVER STUDENTS)
DROP POLICY IF EXISTS "mentor_notes_staff_same_college_only" ON public.mentor_notes;
CREATE POLICY "mentor_notes_staff_same_college_only" ON public.mentor_notes
  FOR ALL TO authenticated
  USING (public.is_staff_of_college(college_id) OR public.is_admin())
  WITH CHECK (public.is_staff_of_college(college_id) OR public.is_admin());

-- 31. college_verification_requests
DROP POLICY IF EXISTS "college_verif_req_select" ON public.college_verification_requests;
CREATE POLICY "college_verif_req_select" ON public.college_verification_requests
  FOR SELECT TO authenticated
  USING (submitted_by = auth.uid() OR public.is_college_admin_of(college_id) OR public.is_admin());

DROP POLICY IF EXISTS "college_verif_req_insert" ON public.college_verification_requests;
CREATE POLICY "college_verif_req_insert" ON public.college_verification_requests
  FOR INSERT TO authenticated
  WITH CHECK (submitted_by = auth.uid());

DROP POLICY IF EXISTS "college_verif_req_update_admin" ON public.college_verification_requests;
CREATE POLICY "college_verif_req_update_admin" ON public.college_verification_requests
  FOR UPDATE TO authenticated
  USING (public.is_admin());

-- 32. platform_activity_logs
DROP POLICY IF EXISTS "activity_logs_admin_only" ON public.platform_activity_logs;
CREATE POLICY "activity_logs_admin_only" ON public.platform_activity_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- 33. notifications
DROP POLICY IF EXISTS "notifications_own_only" ON public.notifications;
CREATE POLICY "notifications_own_only" ON public.notifications
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- 34. moderation_reports
DROP POLICY IF EXISTS "moderation_reports_insert" ON public.moderation_reports;
CREATE POLICY "moderation_reports_insert" ON public.moderation_reports
  FOR INSERT TO authenticated
  WITH CHECK (reported_by_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "moderation_reports_admin_select_update" ON public.moderation_reports;
CREATE POLICY "moderation_reports_admin_select_update" ON public.moderation_reports
  FOR SELECT TO authenticated
  USING (reported_by_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "moderation_reports_admin_update" ON public.moderation_reports;
CREATE POLICY "moderation_reports_admin_update" ON public.moderation_reports
  FOR UPDATE TO authenticated
  USING (public.is_admin());

-- 35. suspicious_opportunities
DROP POLICY IF EXISTS "suspicious_opps_insert_any" ON public.suspicious_opportunities;
CREATE POLICY "suspicious_opps_insert_any" ON public.suspicious_opportunities
  FOR INSERT TO anon, authenticated
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "suspicious_opps_select_admin" ON public.suspicious_opportunities;
CREATE POLICY "suspicious_opps_select_admin" ON public.suspicious_opportunities
  FOR SELECT TO authenticated
  USING (reported_by_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "suspicious_opps_update_admin" ON public.suspicious_opportunities;
CREATE POLICY "suspicious_opps_update_admin" ON public.suspicious_opportunities
  FOR UPDATE TO authenticated
  USING (public.is_admin());

-- 36. platform_settings
DROP POLICY IF EXISTS "platform_settings_select_authenticated" ON public.platform_settings;
CREATE POLICY "platform_settings_select_authenticated" ON public.platform_settings
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "platform_settings_update_admin" ON public.platform_settings;
CREATE POLICY "platform_settings_update_admin" ON public.platform_settings
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 37. career_pilot_sessions & 38. career_pilot_messages
DROP POLICY IF EXISTS "career_pilot_sessions_own" ON public.career_pilot_sessions;
CREATE POLICY "career_pilot_sessions_own" ON public.career_pilot_sessions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "career_pilot_messages_own" ON public.career_pilot_messages;
CREATE POLICY "career_pilot_messages_own" ON public.career_pilot_messages
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 39. contact_inquiries
DROP POLICY IF EXISTS "contact_inquiries_insert_any" ON public.contact_inquiries;
CREATE POLICY "contact_inquiries_insert_any" ON public.contact_inquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "contact_inquiries_admin_select" ON public.contact_inquiries;
CREATE POLICY "contact_inquiries_admin_select" ON public.contact_inquiries
  FOR SELECT TO authenticated
  USING (public.is_admin());
