-- ===========================================
-- Fase 1: Bucket privado y políticas RLS para fotos de ingreso
-- ===========================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'orden-fotos',
  'orden-fotos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS orden_fotos_admin_select ON storage.objects;
DROP POLICY IF EXISTS orden_fotos_admin_insert ON storage.objects;
DROP POLICY IF EXISTS orden_fotos_admin_update ON storage.objects;
DROP POLICY IF EXISTS orden_fotos_admin_delete ON storage.objects;

CREATE POLICY orden_fotos_admin_select ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'orden-fotos' AND (select public.is_admin_user()));

CREATE POLICY orden_fotos_admin_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'orden-fotos' AND (select public.is_admin_user()));

CREATE POLICY orden_fotos_admin_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'orden-fotos' AND (select public.is_admin_user()))
  WITH CHECK (bucket_id = 'orden-fotos' AND (select public.is_admin_user()));

CREATE POLICY orden_fotos_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'orden-fotos' AND (select public.is_admin_user()));
