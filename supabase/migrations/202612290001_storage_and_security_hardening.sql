-- ============================================================================
-- iVote Migration 0010: Storage Buckets for Candidate Photos & Institution Logos
-- Strictly scoped: public read, authenticated image upload/delete (max 5 MB).
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'candidate-photos',
    'candidate-photos',
    TRUE,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'institution-assets',
    'institution-assets',
    TRUE,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read for candidate photos & institution logos
DROP POLICY IF EXISTS candidate_photos_public_read ON storage.objects;
CREATE POLICY candidate_photos_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id IN ('candidate-photos', 'institution-assets'));

-- Tenant-scoped upload: folder path must start with `<institution_id>/...`
DROP POLICY IF EXISTS candidate_photos_tenant_insert ON storage.objects;
CREATE POLICY candidate_photos_tenant_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('candidate-photos', 'institution-assets')
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
        AND (
          public.has_institution_permission(((storage.foldername(name))[1])::UUID, 'candidates.manage')
          OR public.has_institution_permission(((storage.foldername(name))[1])::UUID, 'institution.manage')
        )
      )
    )
  );

DROP POLICY IF EXISTS candidate_photos_tenant_delete ON storage.objects;
CREATE POLICY candidate_photos_tenant_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('candidate-photos', 'institution-assets')
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
        AND (
          public.has_institution_permission(((storage.foldername(name))[1])::UUID, 'candidates.manage')
          OR public.has_institution_permission(((storage.foldername(name))[1])::UUID, 'institution.manage')
        )
      )
    )
  );
