-- ============================================================================
-- UNIVEXA — 003 SUPABASE STORAGE BUCKETS & STORAGE RLS POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'study-materials',
    'study-materials',
    FALSE,
    26214400, -- 25 MB
    ARRAY[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ]
  ),
  (
    'community-uploads',
    'community-uploads',
    TRUE,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'college-verification-documents',
    'college-verification-documents',
    FALSE,
    10485760, -- 10 MB
    ARRAY['application/pdf', 'image/jpeg', 'image/png']
  ),
  (
    'profile-avatars',
    'profile-avatars',
    TRUE,
    2097152, -- 2 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'event-images',
    'event-images',
    TRUE,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'resume-uploads',
    'resume-uploads',
    FALSE,
    8388608, -- 8 MB
    ARRAY['application/pdf', 'text/plain', 'text/markdown', 'image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- STORAGE OBJECT POLICIES
-- Object path convention: <user_id>/<filename>
-- ----------------------------------------------------------------------------

-- 1. study-materials (Private bucket; downloads served via server signed URLs)
DROP POLICY IF EXISTS "study_materials_storage_insert" ON storage.objects;
CREATE POLICY "study_materials_storage_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'study-materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "study_materials_storage_delete" ON storage.objects;
CREATE POLICY "study_materials_storage_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'study-materials'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

-- 2. community-uploads (Public read for approved feed images; user-scoped write/delete)
DROP POLICY IF EXISTS "community_uploads_public_read" ON storage.objects;
CREATE POLICY "community_uploads_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'community-uploads');

DROP POLICY IF EXISTS "community_uploads_auth_insert" ON storage.objects;
CREATE POLICY "community_uploads_auth_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'community-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "community_uploads_owner_delete" ON storage.objects;
CREATE POLICY "community_uploads_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'community-uploads'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

-- 3. college-verification-documents (Private; only uploader & platform admin)
DROP POLICY IF EXISTS "verif_docs_insert" ON storage.objects;
CREATE POLICY "verif_docs_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'college-verification-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "verif_docs_select_owner_or_admin" ON storage.objects;
CREATE POLICY "verif_docs_select_owner_or_admin" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'college-verification-documents'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

-- 4. profile-avatars
DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'profile-avatars');

DROP POLICY IF EXISTS "avatars_owner_write" ON storage.objects;
CREATE POLICY "avatars_owner_write" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 5. event-images
DROP POLICY IF EXISTS "event_images_public_read" ON storage.objects;
CREATE POLICY "event_images_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'event-images');

DROP POLICY IF EXISTS "event_images_staff_college_write" ON storage.objects;
CREATE POLICY "event_images_staff_college_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'event-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.current_user_role() IN ('college', 'staff', 'admin')
  );

-- 6. resume-uploads (Private; strictly owner)
DROP POLICY IF EXISTS "resume_uploads_owner_only" ON storage.objects;
CREATE POLICY "resume_uploads_owner_only" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'resume-uploads'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  )
  WITH CHECK (
    bucket_id = 'resume-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
