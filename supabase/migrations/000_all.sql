-- ========== 001_initial_schema.sql ==========

-- ===========================================
-- RM Servicio Tecnico - Esquema de Base de Datos
-- ===========================================

-- Productos / Inventario
CREATE TABLE IF NOT EXISTS productos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nombre TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN ('heladera', 'lavarropas', 'repuesto', 'otro')),
  estado TEXT NOT NULL CHECK (estado IN ('nuevo', 'reparado', 'en_reparacion', 'para_repuesto')),
  precio INTEGER DEFAULT 0,
  costo_usd NUMERIC(10,2) DEFAULT 0,
  costo_pesos INTEGER DEFAULT 0,
  cantidad INTEGER DEFAULT 0,
  ubicacion TEXT DEFAULT '',
  imagen TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  publicado_en_ml BOOLEAN DEFAULT false,
  link_ml TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Ordenes de Trabajo
CREATE TABLE IF NOT EXISTS ordenes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  cliente_nombre TEXT NOT NULL,
  cliente_telefono TEXT NOT NULL,
  equipo TEXT NOT NULL,
  marca TEXT DEFAULT '',
  modelo TEXT DEFAULT '',
  problema_reportado TEXT NOT NULL,
  diagnostico TEXT DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'recibido' CHECK (estado IN ('recibido', 'en_diagnostico', 'en_reparacion', 'listo', 'entregado')),
  fecha_ingreso DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_estimada DATE,
  presupuesto INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Historial de cambios de estado de ordenes
CREATE TABLE IF NOT EXISTS historial_ordenes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  orden_id UUID NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  estado_anterior TEXT,
  estado_nuevo TEXT NOT NULL,
  nota TEXT DEFAULT '',
  fecha TIMESTAMPTZ DEFAULT now()
);

-- Ventas
CREATE TABLE IF NOT EXISTS ventas (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  total INTEGER NOT NULL,
  canal TEXT NOT NULL CHECK (canal IN ('local', 'mercadolibre', 'instagram', 'otro')),
  metodo_pago TEXT NOT NULL CHECK (metodo_pago IN ('efectivo', 'transferencia', 'tarjeta', 'mercadopago')),
  cliente_nombre TEXT DEFAULT '',
  fecha TIMESTAMPTZ DEFAULT now()
);

-- Items de cada venta
CREATE TABLE IF NOT EXISTS venta_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  venta_id UUID NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id UUID,
  nombre TEXT NOT NULL,
  cantidad INTEGER NOT NULL,
  precio_unitario INTEGER NOT NULL
);

-- Settings (key-value)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Trigger para auto-update de updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER productos_updated_at
  BEFORE UPDATE ON productos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER ordenes_updated_at
  BEFORE UPDATE ON ordenes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Indices
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria);
CREATE INDEX IF NOT EXISTS idx_productos_estado ON productos(estado);
CREATE INDEX IF NOT EXISTS idx_ordenes_estado ON ordenes(estado);
CREATE INDEX IF NOT EXISTS idx_ordenes_cliente ON ordenes(cliente_nombre);
CREATE INDEX IF NOT EXISTS idx_historial_orden ON historial_ordenes(orden_id);
CREATE INDEX IF NOT EXISTS idx_venta_items_venta ON venta_items(venta_id);

-- Settings default
INSERT INTO settings (key, value) VALUES 
  ('cotizacion_dolar', '1200'::jsonb),
  ('margen_global', '50'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Row Level Security (permisivo por ahora)
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE historial_ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ventas ENABLE ROW LEVEL SECURITY;
ALTER TABLE venta_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "allow_all_productos" ON productos FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_ordenes" ON ordenes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_historial" ON historial_ordenes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_ventas" ON ventas FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_venta_items" ON venta_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_settings" ON settings FOR ALL USING (true) WITH CHECK (true);

-- ========== 002_admin_auth.sql ==========

-- ===========================================
-- Seguridad de admin con Supabase Auth
-- ===========================================

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT coalesce((auth.jwt() -> 'user_metadata' ->> 'role'), '') = 'admin';
$$;

DROP POLICY IF EXISTS allow_all_productos ON productos;
DROP POLICY IF EXISTS allow_all_ordenes ON ordenes;
DROP POLICY IF EXISTS allow_all_historial ON historial_ordenes;
DROP POLICY IF EXISTS allow_all_ventas ON ventas;
DROP POLICY IF EXISTS allow_all_venta_items ON venta_items;
DROP POLICY IF EXISTS allow_all_settings ON settings;

CREATE POLICY productos_admin_select ON productos
  FOR SELECT USING (public.is_admin_user());
CREATE POLICY productos_admin_insert ON productos
  FOR INSERT WITH CHECK (public.is_admin_user());
CREATE POLICY productos_admin_update ON productos
  FOR UPDATE USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
CREATE POLICY productos_admin_delete ON productos
  FOR DELETE USING (public.is_admin_user());

CREATE POLICY ordenes_admin_select ON ordenes
  FOR SELECT USING (public.is_admin_user());
CREATE POLICY ordenes_admin_insert ON ordenes
  FOR INSERT WITH CHECK (public.is_admin_user());
CREATE POLICY ordenes_admin_update ON ordenes
  FOR UPDATE USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
CREATE POLICY ordenes_admin_delete ON ordenes
  FOR DELETE USING (public.is_admin_user());

CREATE POLICY historial_admin_select ON historial_ordenes
  FOR SELECT USING (public.is_admin_user());
CREATE POLICY historial_admin_insert ON historial_ordenes
  FOR INSERT WITH CHECK (public.is_admin_user());
CREATE POLICY historial_admin_update ON historial_ordenes
  FOR UPDATE USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
CREATE POLICY historial_admin_delete ON historial_ordenes
  FOR DELETE USING (public.is_admin_user());

CREATE POLICY ventas_admin_select ON ventas
  FOR SELECT USING (public.is_admin_user());
CREATE POLICY ventas_admin_insert ON ventas
  FOR INSERT WITH CHECK (public.is_admin_user());
CREATE POLICY ventas_admin_update ON ventas
  FOR UPDATE USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
CREATE POLICY ventas_admin_delete ON ventas
  FOR DELETE USING (public.is_admin_user());

CREATE POLICY venta_items_admin_select ON venta_items
  FOR SELECT USING (public.is_admin_user());
CREATE POLICY venta_items_admin_insert ON venta_items
  FOR INSERT WITH CHECK (public.is_admin_user());
CREATE POLICY venta_items_admin_update ON venta_items
  FOR UPDATE USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
CREATE POLICY venta_items_admin_delete ON venta_items
  FOR DELETE USING (public.is_admin_user());

CREATE POLICY settings_admin_select ON settings
  FOR SELECT USING (public.is_admin_user());
CREATE POLICY settings_admin_insert ON settings
  FOR INSERT WITH CHECK (public.is_admin_user());
CREATE POLICY settings_admin_update ON settings
  FOR UPDATE USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
CREATE POLICY settings_admin_delete ON settings
  FOR DELETE USING (public.is_admin_user());

-- ========== 003_public_order_rpc.sql ==========

-- ===========================================
-- Busqueda Publica de Ordenes Segura
-- ===========================================

-- Funcion para obtener una orden publica de forma segura por su UUID
CREATE OR REPLACE FUNCTION get_order_by_id_public(order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSONB;
  o RECORD;
BEGIN
  -- Buscar la orden por ID exacto
  SELECT * INTO o FROM ordenes WHERE id = order_id;
  
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Retornar solo datos no sensibles publicos
  SELECT jsonb_build_object(
    'orden', jsonb_build_object(
      'id', o.id,
      'equipo', o.equipo,
      'marca', o.marca,
      'modelo', o.modelo,
      'estado', o.estado
    ),
    'historial', (
      SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
          'id', h.id,
          'estado_nuevo', h.estado_nuevo,
          'nota', h.nota,
          'fecha', h.fecha
        )
      ), '[]'::jsonb)
      FROM historial_ordenes h 
      WHERE h.orden_id = o.id
    )
  ) INTO result;

  RETURN result;
END;
$$;

-- ========== 004_grant_public_rpc.sql ==========

-- Permite que usuarios anonimos consulten el estado de su orden via RPC
GRANT EXECUTE ON FUNCTION public.get_order_by_id_public(UUID) TO anon, authenticated;

-- ========== 005_security_and_orders_phase0.sql ==========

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

-- ========== 006_storage_orden_fotos.sql ==========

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
