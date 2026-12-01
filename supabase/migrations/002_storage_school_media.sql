-- Storage bucket for brochure and inbox PDFs.
-- Run after 001_admission_desk.sql. Adjust if your project already has the bucket.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'school-media',
  'school-media',
  TRUE,
  16777216,
  ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read for brochure links used by WhatsApp Cloud API (needs a reachable HTTPS URL).
DROP POLICY IF EXISTS "school_media_public_read" ON storage.objects;
CREATE POLICY "school_media_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'school-media');

-- Service role / authenticated uploads (dashboard uses service role on the server).
DROP POLICY IF EXISTS "school_media_service_write" ON storage.objects;
CREATE POLICY "school_media_service_write"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'school-media');

DROP POLICY IF EXISTS "school_media_service_update" ON storage.objects;
CREATE POLICY "school_media_service_update"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'school-media');

DROP POLICY IF EXISTS "school_media_service_delete" ON storage.objects;
CREATE POLICY "school_media_service_delete"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'school-media');
