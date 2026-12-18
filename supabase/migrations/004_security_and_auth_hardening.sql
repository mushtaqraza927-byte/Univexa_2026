-- ============================================================================
-- UNIVEXA — 004 SECURITY DEFINER & SEARCH_PATH HARDENING
-- Fixes:
--   1. Mutable search_path on set_updated_at() and normalize_college_key(TEXT)
--   2. Revokes direct anon/authenticated EXECUTE on trigger-only SECURITY DEFINER functions
--   3. Revokes anon EXECUTE on RLS helper SECURITY DEFINER functions while keeping
--      authenticated EXECUTE required by RLS policies
-- ============================================================================

-- 1. Pin immutable / deterministic search_path on utility functions from 001
ALTER FUNCTION public.set_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION public.normalize_college_key(TEXT) SET search_path = public, pg_temp;

-- Pin pg_temp alongside public on trigger & RLS SECURITY DEFINER functions
ALTER FUNCTION public.increment_material_downloads() SET search_path = public, pg_temp;
ALTER FUNCTION public.sync_community_members_count() SET search_path = public, pg_temp;
ALTER FUNCTION public.sync_post_likes_count() SET search_path = public, pg_temp;
ALTER FUNCTION public.enforce_project_capacity() SET search_path = public, pg_temp;
ALTER FUNCTION public.enforce_and_sync_event_capacity() SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_new_auth_user() SET search_path = public, pg_temp;
ALTER FUNCTION public.guard_profile_privilege_columns() SET search_path = public, pg_temp;
ALTER FUNCTION public.current_user_role() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_active_account() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_admin() SET search_path = public, pg_temp;
ALTER FUNCTION public.user_college_id() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_approved_college_member(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION public.is_staff_of_college(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION public.is_college_admin_of(UUID) SET search_path = public, pg_temp;

-- 2. Trigger-only functions: block direct RPC execution by anon & authenticated
--    (PostgreSQL triggers continue executing normally without invoking-user EXECUTE grant)
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO service_role;

REVOKE ALL ON FUNCTION public.increment_material_downloads() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_material_downloads() TO service_role;

REVOKE ALL ON FUNCTION public.sync_community_members_count() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_community_members_count() TO service_role;

REVOKE ALL ON FUNCTION public.sync_post_likes_count() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_post_likes_count() TO service_role;

REVOKE ALL ON FUNCTION public.enforce_project_capacity() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_project_capacity() TO service_role;

REVOKE ALL ON FUNCTION public.enforce_and_sync_event_capacity() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_and_sync_event_capacity() TO service_role;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_auth_user() TO service_role;

REVOKE ALL ON FUNCTION public.guard_profile_privilege_columns() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_profile_privilege_columns() TO service_role;

-- 3. RLS helper SECURITY DEFINER functions: revoke anon & PUBLIC, preserve authenticated
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_active_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_account() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.user_college_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_college_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_approved_college_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_approved_college_member(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_staff_of_college(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff_of_college(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_college_admin_of(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_college_admin_of(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.normalize_college_key(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.normalize_college_key(TEXT) TO authenticated, service_role;
