-- Storage setup for the Zequee development project.
-- Intentionally no client upload/list/read policies are added. The product
-- bucket's public flag enables object downloads only; the private bucket stays
-- private. The trusted Zequee backend must authorize any privileged Storage API
-- write after checking its own admin session or customer ownership.

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES
  (
    'product-media',
    'product-media',
    TRUE,
    8388608,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
  ),
  (
    'studio-private',
    'studio-private',
    FALSE,
    8388608,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
  )
ON CONFLICT (id) DO NOTHING;

-- Deny Storage REST access to Supabase Auth clients. RLS is already enabled on
-- storage.objects. Supabase service_role bypasses RLS and must only be used by
-- server-side code after Zequee's own authorization checks; never ship it to a
-- browser. This also prevents authenticated listing for the public bucket.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'zequee_deny_direct_storage_clients'
  ) THEN
    EXECUTE 'CREATE POLICY zequee_deny_direct_storage_clients
      ON storage.objects
      AS RESTRICTIVE
      FOR ALL
      TO anon, authenticated
      USING (FALSE)
      WITH CHECK (FALSE)';
  END IF;
END;
$$;
