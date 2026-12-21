-- ============================================================================
-- Migration 005: Inter-College / Intra-College Scope for Events & Placements
-- Run in Supabase SQL Editor after migrations 001–004.
-- ============================================================================

-- 1. Add scope column to public.events
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'Inter-College'
  CHECK (scope IN ('Inter-College', 'Intra-College'));

CREATE INDEX IF NOT EXISTS idx_events_scope_college
  ON public.events(scope, college_id, created_at DESC);

-- 2. Add scope column to public.placement_opportunities
ALTER TABLE public.placement_opportunities
  ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'Inter-College'
  CHECK (scope IN ('Inter-College', 'Intra-College'));

CREATE INDEX IF NOT EXISTS idx_placements_scope_college
  ON public.placement_opportunities(scope, college_id, created_at DESC);

-- 3. Tighten RLS SELECT policies so Intra-College items are visible only to
--    same-college members, the creator, or platform admins.
DROP POLICY IF EXISTS "events_select" ON public.events;
CREATE POLICY "events_select" ON public.events
  FOR SELECT TO authenticated
  USING (
    scope = 'Inter-College'
    OR created_by = auth.uid()
    OR (college_id IS NOT NULL AND college_id = public.user_college_id())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "placements_select" ON public.placement_opportunities;
CREATE POLICY "placements_select" ON public.placement_opportunities
  FOR SELECT TO authenticated
  USING (
    scope = 'Inter-College'
    OR created_by = auth.uid()
    OR (college_id IS NOT NULL AND college_id = public.user_college_id())
    OR public.is_admin()
  );

-- 4. Allow active staff members as well as college admins and platform admins
--    to publish/manage placement opportunities.
DROP POLICY IF EXISTS "placements_manage_college_admin" ON public.placement_opportunities;
CREATE POLICY "placements_manage_college_admin" ON public.placement_opportunities
  FOR ALL TO authenticated
  USING (
    public.current_user_role() IN ('college', 'staff', 'admin')
    AND public.is_active_account()
    AND (
      public.is_admin()
      OR created_by = auth.uid()
      OR (college_id IS NOT NULL AND college_id = public.user_college_id())
    )
  )
  WITH CHECK (
    public.current_user_role() IN ('college', 'staff', 'admin')
    AND public.is_active_account()
  );
