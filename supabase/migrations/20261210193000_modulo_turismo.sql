-- ============================================================================
-- MIGRACIÓN: MÓDULO TURISMO (TRASLADOS UBI)
-- Tablas: turismo_config, turismo_paquetes, turismo_choferes,
--         turismo_solicitudes, turismo_postulaciones
-- Storage: bucket público 'turismo_media'
-- ============================================================================

-- 1. Bucket de Storage para imágenes de paquetes/destinos turísticos
INSERT INTO storage.buckets (id, name, public)
VALUES ('turismo_media', 'turismo_media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public Access turismo_media" ON storage.objects;
CREATE POLICY "Public Access turismo_media" ON storage.objects
    FOR SELECT USING (bucket_id = 'turismo_media');

DROP POLICY IF EXISTS "Admin Upload turismo_media" ON storage.objects;
CREATE POLICY "Admin Upload turismo_media" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'turismo_media'
        AND auth.role() = 'authenticated'
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );

DROP POLICY IF EXISTS "Admin Update turismo_media" ON storage.objects;
CREATE POLICY "Admin Update turismo_media" ON storage.objects
    FOR UPDATE USING (
        bucket_id = 'turismo_media'
        AND auth.role() = 'authenticated'
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );

DROP POLICY IF EXISTS "Admin Delete turismo_media" ON storage.objects;
CREATE POLICY "Admin Delete turismo_media" ON storage.objects
    FOR DELETE USING (
        bucket_id = 'turismo_media'
        AND auth.role() = 'authenticated'
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );

-- ============================================================================
-- 2. TABLA: turismo_config (1 fila por organización)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.turismo_config (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizacion_id         UUID NOT NULL UNIQUE REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    activo                  BOOLEAN NOT NULL DEFAULT false,
    visible_pasajeros       BOOLEAN NOT NULL DEFAULT true,
    visible_choferes        BOOLEAN NOT NULL DEFAULT true,
    modo_asignacion         TEXT NOT NULL DEFAULT 'ambos'
                            CHECK (modo_asignacion IN ('manual_admin', 'postulacion_choferes', 'ambos')),
    descuento_socio_pct     NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (descuento_socio_pct >= 0 AND descuento_socio_pct <= 100),
    comision_chofer_pct     NUMERIC(5,2) NOT NULL DEFAULT 15 CHECK (comision_chofer_pct >= 0 AND comision_chofer_pct <= 100),
    sena_porcentaje         NUMERIC(5,2) NOT NULL DEFAULT 30 CHECK (sena_porcentaje >= 0 AND sena_porcentaje <= 100),
    anticipacion_min_horas  INTEGER NOT NULL DEFAULT 4 CHECK (anticipacion_min_horas >= 0),
    whatsapp_contacto       TEXT,
    mensaje_bienvenida      TEXT DEFAULT 'Traslados privados y experiencias turísticas con choferes habilitados.',
    politica_cancelacion    TEXT DEFAULT 'Cancelación sin cargo hasta 12 horas antes de la salida.',
    categorias_activas      JSONB NOT NULL DEFAULT '["Pesca Deportiva","Esteros y Naturaleza","City Tour","Playas y Costanera","Interior Provincial","Hotel / Aeropuerto"]'::jsonb,
    updated_by              UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. TABLA: turismo_paquetes (Catálogo de paquetes y destinos)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.turismo_paquetes (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizacion_id         UUID NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    titulo                  TEXT NOT NULL,
    categoria               TEXT NOT NULL,
    subtitulo               TEXT,
    descripcion             TEXT,
    itinerario              TEXT,
    origen_sugerido         TEXT,
    destino_nombre          TEXT NOT NULL,
    destino_lat             DOUBLE PRECISION,
    destino_lng             DOUBLE PRECISION,
    duracion_estimada       TEXT,
    capacidad_max           INTEGER NOT NULL DEFAULT 4 CHECK (capacidad_max >= 1),
    tipo_precio             TEXT NOT NULL DEFAULT 'fijo'
                            CHECK (tipo_precio IN ('fijo', 'por_persona', 'a_cotizar')),
    precio_base             NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (precio_base >= 0),
    incluye_espera          BOOLEAN NOT NULL DEFAULT false,
    incluye_ida_vuelta      BOOLEAN NOT NULL DEFAULT true,
    incluye_peajes          BOOLEAN NOT NULL DEFAULT false,
    imagen_url              TEXT,
    galeria_urls            JSONB NOT NULL DEFAULT '[]'::jsonb,
    destacado               BOOLEAN NOT NULL DEFAULT false,
    activo                  BOOLEAN NOT NULL DEFAULT true,
    orden                   INTEGER NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. TABLA: turismo_choferes (Habilitación y perfil turístico del chofer)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.turismo_choferes (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizacion_id         UUID NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    chofer_id               UUID NOT NULL UNIQUE REFERENCES public.choferes(id) ON DELETE CASCADE,
    habilitado              BOOLEAN NOT NULL DEFAULT false,
    solicitud_pendiente     BOOLEAN NOT NULL DEFAULT false,
    tipo_vehiculo           TEXT,
    capacidad_pasajeros     INTEGER NOT NULL DEFAULT 4 CHECK (capacidad_pasajeros >= 1),
    acepta_equipo_pesca     BOOLEAN NOT NULL DEFAULT false,
    idiomas                 TEXT,
    notas_admin             TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. TABLA: turismo_solicitudes (Reservas y cotizaciones turísticas)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.turismo_solicitudes (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizacion_id         UUID NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    paquete_id              UUID REFERENCES public.turismo_paquetes(id) ON DELETE SET NULL,
    cliente_id              UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    chofer_id               UUID REFERENCES public.choferes(id) ON DELETE SET NULL,
    es_personalizado        BOOLEAN NOT NULL DEFAULT false,
    titulo_servicio         TEXT NOT NULL,
    fecha_salida            DATE NOT NULL,
    hora_salida             TIME NOT NULL,
    punto_retiro            TEXT NOT NULL,
    punto_retiro_lat        DOUBLE PRECISION,
    punto_retiro_lng        DOUBLE PRECISION,
    destino_texto           TEXT NOT NULL,
    cantidad_pasajeros      INTEGER NOT NULL DEFAULT 1 CHECK (cantidad_pasajeros >= 1),
    requiere_equipaje_extra BOOLEAN NOT NULL DEFAULT false,
    observaciones           TEXT,
    es_socio_vip            BOOLEAN NOT NULL DEFAULT false,
    descuento_aplicado_pct  NUMERIC(5,2) NOT NULL DEFAULT 0,
    precio_estimado         NUMERIC(12,2),
    precio_final            NUMERIC(12,2),
    estado                  TEXT NOT NULL DEFAULT 'pendiente'
                            CHECK (estado IN ('pendiente','cotizada','confirmada','asignada','en_curso','finalizada','cancelada')),
    motivo_cancelacion      TEXT,
    gestionado_por          UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. TABLA: turismo_postulaciones (Postulaciones de choferes a solicitudes)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.turismo_postulaciones (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizacion_id         UUID NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    solicitud_id            UUID NOT NULL REFERENCES public.turismo_solicitudes(id) ON DELETE CASCADE,
    chofer_id               UUID NOT NULL REFERENCES public.choferes(id) ON DELETE CASCADE,
    mensaje                 TEXT,
    estado                  TEXT NOT NULL DEFAULT 'pendiente'
                            CHECK (estado IN ('pendiente','aprobada','rechazada')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_turismo_postulacion UNIQUE (solicitud_id, chofer_id)
);

-- ============================================================================
-- 7. ÍNDICES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_turismo_config_org ON public.turismo_config(organizacion_id);
CREATE INDEX IF NOT EXISTS idx_turismo_paquetes_org_activo ON public.turismo_paquetes(organizacion_id, activo, orden);
CREATE INDEX IF NOT EXISTS idx_turismo_choferes_org_hab ON public.turismo_choferes(organizacion_id, habilitado);
CREATE INDEX IF NOT EXISTS idx_turismo_solicitudes_org_estado ON public.turismo_solicitudes(organizacion_id, estado, fecha_salida);
CREATE INDEX IF NOT EXISTS idx_turismo_solicitudes_cliente ON public.turismo_solicitudes(cliente_id);
CREATE INDEX IF NOT EXISTS idx_turismo_solicitudes_chofer ON public.turismo_solicitudes(chofer_id);
CREATE INDEX IF NOT EXISTS idx_turismo_postulaciones_solicitud ON public.turismo_postulaciones(solicitud_id);
CREATE INDEX IF NOT EXISTS idx_turismo_postulaciones_chofer ON public.turismo_postulaciones(chofer_id);

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.turismo_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turismo_paquetes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turismo_choferes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turismo_solicitudes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turismo_postulaciones ENABLE ROW LEVEL SECURITY;

-- turismo_config
DROP POLICY IF EXISTS "turismo_config_select_org" ON public.turismo_config;
CREATE POLICY "turismo_config_select_org" ON public.turismo_config
    FOR SELECT USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
    );

DROP POLICY IF EXISTS "turismo_config_admin_all" ON public.turismo_config;
CREATE POLICY "turismo_config_admin_all" ON public.turismo_config
    FOR ALL USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );

-- turismo_paquetes
DROP POLICY IF EXISTS "turismo_paquetes_select_org" ON public.turismo_paquetes;
CREATE POLICY "turismo_paquetes_select_org" ON public.turismo_paquetes
    FOR SELECT USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND (activo = true OR public.get_auth_rol() IN ('admin', 'superadmin'))
    );

DROP POLICY IF EXISTS "turismo_paquetes_admin_all" ON public.turismo_paquetes;
CREATE POLICY "turismo_paquetes_admin_all" ON public.turismo_paquetes
    FOR ALL USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );

-- turismo_choferes
DROP POLICY IF EXISTS "turismo_choferes_select" ON public.turismo_choferes;
CREATE POLICY "turismo_choferes_select" ON public.turismo_choferes
    FOR SELECT USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND (
            EXISTS (SELECT 1 FROM public.choferes c WHERE c.id = chofer_id AND c.usuario_id = auth.uid())
            OR public.get_auth_rol() IN ('admin', 'superadmin')
        )
    );

DROP POLICY IF EXISTS "turismo_choferes_admin_all" ON public.turismo_choferes;
CREATE POLICY "turismo_choferes_admin_all" ON public.turismo_choferes
    FOR ALL USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );

-- turismo_solicitudes
DROP POLICY IF EXISTS "turismo_solicitudes_select" ON public.turismo_solicitudes;
CREATE POLICY "turismo_solicitudes_select" ON public.turismo_solicitudes
    FOR SELECT USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND (
            cliente_id = auth.uid()
            OR EXISTS (SELECT 1 FROM public.choferes c WHERE c.id = chofer_id AND c.usuario_id = auth.uid())
            OR (
                estado = 'confirmada'
                AND chofer_id IS NULL
                AND EXISTS (
                    SELECT 1 FROM public.turismo_choferes tc
                    JOIN public.choferes c ON c.id = tc.chofer_id
                    WHERE c.usuario_id = auth.uid() AND tc.habilitado = true
                )
            )
            OR public.get_auth_rol() IN ('admin', 'superadmin')
        )
    );

DROP POLICY IF EXISTS "turismo_solicitudes_cliente_insert" ON public.turismo_solicitudes;
CREATE POLICY "turismo_solicitudes_cliente_insert" ON public.turismo_solicitudes
    FOR INSERT WITH CHECK (
        cliente_id = auth.uid()
        AND organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
    );

DROP POLICY IF EXISTS "turismo_solicitudes_admin_all" ON public.turismo_solicitudes;
CREATE POLICY "turismo_solicitudes_admin_all" ON public.turismo_solicitudes
    FOR ALL USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );

-- turismo_postulaciones
DROP POLICY IF EXISTS "turismo_postulaciones_select" ON public.turismo_postulaciones;
CREATE POLICY "turismo_postulaciones_select" ON public.turismo_postulaciones
    FOR SELECT USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND (
            EXISTS (SELECT 1 FROM public.choferes c WHERE c.id = chofer_id AND c.usuario_id = auth.uid())
            OR public.get_auth_rol() IN ('admin', 'superadmin')
        )
    );

DROP POLICY IF EXISTS "turismo_postulaciones_chofer_insert" ON public.turismo_postulaciones;
CREATE POLICY "turismo_postulaciones_chofer_insert" ON public.turismo_postulaciones
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.choferes c WHERE c.id = chofer_id AND c.usuario_id = auth.uid())
        AND organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
    );

DROP POLICY IF EXISTS "turismo_postulaciones_admin_all" ON public.turismo_postulaciones;
CREATE POLICY "turismo_postulaciones_admin_all" ON public.turismo_postulaciones
    FOR ALL USING (
        organizacion_id IN (SELECT organizacion_id FROM public.usuarios WHERE id = auth.uid())
        AND public.get_auth_rol() IN ('admin', 'superadmin')
    );
