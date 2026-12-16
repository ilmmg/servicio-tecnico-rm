-- ===========================================
-- Fase 0/1/2: Seguridad Admin (app_metadata), RLS, Evolución de Órdenes y Logs
-- ===========================================

-- 1. Hardening de funciones auxiliares (search_path fijo + app_metadata)
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin';
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS productos_updated_at ON public.productos;
CREATE TRIGGER productos_updated_at
  BEFORE UPDATE ON public.productos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS ordenes_updated_at ON public.ordenes;
CREATE TRIGGER ordenes_updated_at
  BEFORE UPDATE ON public.ordenes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 2. Habilitar RLS y recrear políticas con TO authenticated + (select public.is_admin_user())
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ventas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venta_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS allow_all_productos ON public.productos;
DROP POLICY IF EXISTS productos_admin_select ON public.productos;
DROP POLICY IF EXISTS productos_admin_insert ON public.productos;
DROP POLICY IF EXISTS productos_admin_update ON public.productos;
DROP POLICY IF EXISTS productos_admin_delete ON public.productos;

CREATE POLICY productos_admin_select ON public.productos
  FOR SELECT TO authenticated USING ((select public.is_admin_user()));
CREATE POLICY productos_admin_insert ON public.productos
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin_user()));
CREATE POLICY productos_admin_update ON public.productos
  FOR UPDATE TO authenticated USING ((select public.is_admin_user())) WITH CHECK ((select public.is_admin_user()));
CREATE POLICY productos_admin_delete ON public.productos
  FOR DELETE TO authenticated USING ((select public.is_admin_user()));

DROP POLICY IF EXISTS allow_all_ordenes ON public.ordenes;
DROP POLICY IF EXISTS ordenes_admin_select ON public.ordenes;
DROP POLICY IF EXISTS ordenes_admin_insert ON public.ordenes;
DROP POLICY IF EXISTS ordenes_admin_update ON public.ordenes;
DROP POLICY IF EXISTS ordenes_admin_delete ON public.ordenes;

CREATE POLICY ordenes_admin_select ON public.ordenes
  FOR SELECT TO authenticated USING ((select public.is_admin_user()));
CREATE POLICY ordenes_admin_insert ON public.ordenes
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin_user()));
CREATE POLICY ordenes_admin_update ON public.ordenes
  FOR UPDATE TO authenticated USING ((select public.is_admin_user())) WITH CHECK ((select public.is_admin_user()));
CREATE POLICY ordenes_admin_delete ON public.ordenes
  FOR DELETE TO authenticated USING ((select public.is_admin_user()));

DROP POLICY IF EXISTS allow_all_historial ON public.historial_ordenes;
DROP POLICY IF EXISTS historial_admin_select ON public.historial_ordenes;
DROP POLICY IF EXISTS historial_admin_insert ON public.historial_ordenes;
DROP POLICY IF EXISTS historial_admin_update ON public.historial_ordenes;
DROP POLICY IF EXISTS historial_admin_delete ON public.historial_ordenes;

CREATE POLICY historial_admin_select ON public.historial_ordenes
  FOR SELECT TO authenticated USING ((select public.is_admin_user()));
CREATE POLICY historial_admin_insert ON public.historial_ordenes
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin_user()));
CREATE POLICY historial_admin_update ON public.historial_ordenes
  FOR UPDATE TO authenticated USING ((select public.is_admin_user())) WITH CHECK ((select public.is_admin_user()));
CREATE POLICY historial_admin_delete ON public.historial_ordenes
  FOR DELETE TO authenticated USING ((select public.is_admin_user()));

DROP POLICY IF EXISTS allow_all_ventas ON public.ventas;
DROP POLICY IF EXISTS ventas_admin_select ON public.ventas;
DROP POLICY IF EXISTS ventas_admin_insert ON public.ventas;
DROP POLICY IF EXISTS ventas_admin_update ON public.ventas;
DROP POLICY IF EXISTS ventas_admin_delete ON public.ventas;

CREATE POLICY ventas_admin_select ON public.ventas
  FOR SELECT TO authenticated USING ((select public.is_admin_user()));
CREATE POLICY ventas_admin_insert ON public.ventas
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin_user()));
CREATE POLICY ventas_admin_update ON public.ventas
  FOR UPDATE TO authenticated USING ((select public.is_admin_user())) WITH CHECK ((select public.is_admin_user()));
CREATE POLICY ventas_admin_delete ON public.ventas
  FOR DELETE TO authenticated USING ((select public.is_admin_user()));

DROP POLICY IF EXISTS allow_all_venta_items ON public.venta_items;
DROP POLICY IF EXISTS venta_items_admin_select ON public.venta_items;
DROP POLICY IF EXISTS venta_items_admin_insert ON public.venta_items;
DROP POLICY IF EXISTS venta_items_admin_update ON public.venta_items;
DROP POLICY IF EXISTS venta_items_admin_delete ON public.venta_items;

CREATE POLICY venta_items_admin_select ON public.venta_items
  FOR SELECT TO authenticated USING ((select public.is_admin_user()));
CREATE POLICY venta_items_admin_insert ON public.venta_items
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin_user()));
CREATE POLICY venta_items_admin_update ON public.venta_items
  FOR UPDATE TO authenticated USING ((select public.is_admin_user())) WITH CHECK ((select public.is_admin_user()));
CREATE POLICY venta_items_admin_delete ON public.venta_items
  FOR DELETE TO authenticated USING ((select public.is_admin_user()));

DROP POLICY IF EXISTS allow_all_settings ON public.settings;
DROP POLICY IF EXISTS settings_admin_select ON public.settings;
DROP POLICY IF EXISTS settings_admin_insert ON public.settings;
DROP POLICY IF EXISTS settings_admin_update ON public.settings;
DROP POLICY IF EXISTS settings_admin_delete ON public.settings;

CREATE POLICY settings_admin_select ON public.settings
  FOR SELECT TO authenticated USING ((select public.is_admin_user()));
CREATE POLICY settings_admin_insert ON public.settings
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin_user()));
CREATE POLICY settings_admin_update ON public.settings
  FOR UPDATE TO authenticated USING ((select public.is_admin_user())) WITH CHECK ((select public.is_admin_user()));
CREATE POLICY settings_admin_delete ON public.settings
  FOR DELETE TO authenticated USING ((select public.is_admin_user()));

-- 3. Evolución aditiva de public.ordenes para Fase 1 y Fase 2
ALTER TABLE public.ordenes
  ADD COLUMN IF NOT EXISTS numero_orden SERIAL,
  ADD COLUMN IF NOT EXISTS public_token UUID NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS modalidad TEXT NOT NULL DEFAULT 'taller',
  ADD COLUMN IF NOT EXISTS cliente_direccion TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cliente_telefono_norm TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS accesorios TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS fotos_urls TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS garantia_hasta DATE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_ordenes_numero_orden ON public.ordenes(numero_orden);
CREATE UNIQUE INDEX IF NOT EXISTS uq_ordenes_public_token ON public.ordenes(public_token);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ordenes_modalidad_check'
      AND conrelid = 'public.ordenes'::regclass
  ) THEN
    ALTER TABLE public.ordenes
      ADD CONSTRAINT ordenes_modalidad_check CHECK (modalidad IN ('taller', 'domicilio'));
  END IF;
END $$;

DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.ordenes'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ~* '\mestado\M'
  LOOP
    EXECUTE format('ALTER TABLE public.ordenes DROP CONSTRAINT IF EXISTS %I', c.conname);
  END LOOP;

  ALTER TABLE public.ordenes
    ADD CONSTRAINT ordenes_estado_check CHECK (
      estado IN (
        'recibido',
        'en_diagnostico',
        'presupuestado',
        'aprobado',
        'en_reparacion',
        'listo',
        'entregado',
        'rechazado'
      )
    );
END $$;

-- 4. Tabla de logs e idempotencia para notificaciones WhatsApp
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  orden_id UUID NOT NULL REFERENCES public.ordenes(id) ON DELETE CASCADE,
  estado_enviado TEXT NOT NULL,
  canal TEXT NOT NULL DEFAULT 'wa_manual' CHECK (canal IN ('wa_manual', 'wa_api')),
  whatsapp_msg_id TEXT,
  enviado_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_orden ON public.notification_logs(orden_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_logs_wa_api_idempotency
  ON public.notification_logs(orden_id, estado_enviado)
  WHERE canal = 'wa_api';

ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notification_logs_admin_select ON public.notification_logs;
DROP POLICY IF EXISTS notification_logs_admin_insert ON public.notification_logs;
DROP POLICY IF EXISTS notification_logs_admin_update ON public.notification_logs;
DROP POLICY IF EXISTS notification_logs_admin_delete ON public.notification_logs;

CREATE POLICY notification_logs_admin_select ON public.notification_logs
  FOR SELECT TO authenticated USING ((select public.is_admin_user()));
CREATE POLICY notification_logs_admin_insert ON public.notification_logs
  FOR INSERT TO authenticated WITH CHECK ((select public.is_admin_user()));
CREATE POLICY notification_logs_admin_update ON public.notification_logs
  FOR UPDATE TO authenticated USING ((select public.is_admin_user())) WITH CHECK ((select public.is_admin_user()));
CREATE POLICY notification_logs_admin_delete ON public.notification_logs
  FOR DELETE TO authenticated USING ((select public.is_admin_user()));

-- 5. RPCs públicas seguras (SECURITY DEFINER + search_path = '')
CREATE OR REPLACE FUNCTION public.get_order_by_id_public(order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  result JSONB;
  o RECORD;
BEGIN
  SELECT * INTO o FROM public.ordenes WHERE id = order_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'orden', jsonb_build_object(
      'id', o.id,
      'numero_orden', o.numero_orden,
      'public_token', o.public_token,
      'modalidad', o.modalidad,
      'equipo', o.equipo,
      'marca', o.marca,
      'modelo', o.modelo,
      'estado', o.estado,
      'diagnostico', o.diagnostico,
      'presupuesto', o.presupuesto,
      'fecha_ingreso', o.fecha_ingreso,
      'fecha_estimada', o.fecha_estimada,
      'garantia_hasta', o.garantia_hasta
    ),
    'historial', (
      SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
          'id', h.id,
          'estado_nuevo', h.estado_nuevo,
          'nota', h.nota,
          'fecha', h.fecha
        ) ORDER BY h.fecha ASC
      ), '[]'::jsonb)
      FROM public.historial_ordenes h
      WHERE h.orden_id = o.id
    )
  ) INTO result;

  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_order_by_token_public(p_token UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  result JSONB;
  o RECORD;
BEGIN
  SELECT * INTO o
  FROM public.ordenes
  WHERE public_token = p_token OR id = p_token
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'orden', jsonb_build_object(
      'id', o.id,
      'numero_orden', o.numero_orden,
      'public_token', o.public_token,
      'modalidad', o.modalidad,
      'equipo', o.equipo,
      'marca', o.marca,
      'modelo', o.modelo,
      'estado', o.estado,
      'diagnostico', o.diagnostico,
      'presupuesto', o.presupuesto,
      'fecha_ingreso', o.fecha_ingreso,
      'fecha_estimada', o.fecha_estimada,
      'garantia_hasta', o.garantia_hasta
    ),
    'historial', (
      SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
          'id', h.id,
          'estado_nuevo', h.estado_nuevo,
          'nota', h.nota,
          'fecha', h.fecha
        ) ORDER BY h.fecha ASC
      ), '[]'::jsonb)
      FROM public.historial_ordenes h
      WHERE h.orden_id = o.id
    )
  ) INTO result;

  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_by_id_public(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_by_token_public(UUID) TO anon, authenticated;
