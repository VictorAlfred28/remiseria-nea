# UBI.md — Contexto del Proyecto, Diseño y Arquitectura para Antigravity

> Archivo maestro de contexto para **Traslados UBI** (`remiseria-nea-main`).  
> Léelo antes de diseñar o implementar cualquier módulo nuevo (especialmente la pestaña **Turismo**).

---

## 1. Visión General del Negocio

**Traslados UBI** es una plataforma integral de movilidad, logística y servicios asociados que opera en **Corrientes Capital y el interior del NEA (Argentina)**, disponible 24/7 en Web y App Android (Capacitor).

Servicios del ecosistema:
- Traslados urbanos inmediatos y reservas programadas.
- Traslados a Aeropuerto, Terminal, Hoteles, ART, Aseguradoras y Empresas con convenio.
- Paquetería y viajes al interior provincial.
- **Turismo y pesca deportiva** (ya mencionado en el menú del Bot de WhatsApp `backend/app/core/bot.py` como opción `5️⃣ Turismo y pesca`, ahora proyectado como módulo completo multi-panel).
- Club de Socios / Carnet Digital VIP con QR, puntos y beneficios en comercios adheridos.
- Gestión de Flota (Titulares), Bolsa de Empleos, Mantenimientos y Trámites.

---

## 2. Stack Tecnológico Real

### Frontend (`frontend/`)
- **Framework**: React 19 + TypeScript + Vite 6 (`frontend/package.json`).
- **Estilos**: Tailwind CSS v4 (`@tailwindcss/vite`, `@import "tailwindcss"` en `frontend/src/index.css`).
- **Móvil Nativo**: Capacitor 8 (`@capacitor/android`, `@capacitor/geolocation`, `@capacitor-community/background-geolocation`).
- **Routing**: `react-router-dom` v7 — **selección dinámica en `frontend/src/App.tsx`**:
  - `HashRouter` cuando `Capacitor.isNativePlatform()` es `true` (obligatorio para evitar pantalla negra en Android/iOS).
  - `BrowserRouter` en Web.
- **Estado global**: Zustand (`frontend/src/store/useAuthStore.ts`).
- **Mapas**: Google Maps (`@react-google-maps/api`) y Leaflet (`react-leaflet` en panel Admin).
- **Iconos**: `lucide-react`.
- **Carruseles / Medios**: `embla-carousel-react` + `embla-carousel-autoplay`, optimizador de imágenes `frontend/src/utils/uploadOptimizer.ts` (convierte HEIC → JPEG y comprime a WebP/PNG con `browser-image-compression`).
- **Cliente HTTP**: Axios en `frontend/src/services/api.ts` (apunta a `API_BASE_URL` en `frontend/src/config.ts`, inyecta JWT desde `localStorage`/`sessionStorage`) + Supabase JS client en `frontend/src/lib/supabase.ts` para consultas/Realtime/Storage.

### Backend (`backend/`)
- **Framework**: FastAPI (Python) con `ORJSONResponse` (`backend/app/main.py`).
- **API Prefix**: `/api/v1` (routers registrados en `backend/app/api/v1/router.py`).
- **Producción**: `https://api.viajesnea.agentech.ar/api/v1` (Frontend web: `https://app.trasladosubi.com` / `https://viajesnea.agentech.ar`).
- **Scheduler**: `APScheduler` en zona horaria `America/Argentina/Buenos_Aires` (recordatorios 08:00 AM, limpieza storage 03:00 AM).
- **Integraciones**:
  - **Supabase** (PostgreSQL + Auth + Realtime + Storage): `backend/app/db/supabase.py`.
  - **Evolution API (WhatsApp)**: `backend/app/core/evolution.py`.
  - **OpenAI (Bot IA WhatsApp)**: `backend/app/core/bot.py`.
  - **Mercado Pago**: `backend/app/api/v1/endpoints/payments.py`.

### Base de Datos (`supabase/migrations/`)
- PostgreSQL en Supabase, arquitectura **multi-tenant aislada por `organizacion_id`**.
- **Row Level Security (RLS)** habilitado con funciones helper existentes:
  - `public.get_auth_rol()`
  - `public.get_current_organizacion_id()`
  - `public.has_role_direct(auth.uid(), '<rol>')`
- Buckets existentes en Storage: `avatars`, `documentos_choferes` (y tabla `file_references` para auditoría/limpieza).

---

## 3. Sistema de Roles y Paneles

UBI soporta **multi-rol**: un usuario tiene un rol primario (`usuarios.rol`) y roles adicionales en la tabla `user_roles`.  
Siempre validar roles usando:
- **Frontend**: `hasRole('...')` de `useAuthStore` o chequeando `role` y `roles`.
- **Backend**: `has_role(claims, '...')` y guards de `backend/app/core/security.py`:
  - `get_current_user`
  - `get_current_admin` (`admin`, `superadmin`)
  - `get_current_chofer` (`chofer`, `admin`, `superadmin`)
  - `get_current_cliente` (`cliente`, `pasajero`, `titular`, `admin`, `superadmin`)
  - `get_current_titular` (`titular`, `admin`, `superadmin`)

### Mapa de Paneles Existentes

| Panel | Ruta (`App.tsx`) | Archivo Principal | Patrón de Navegación Interna |
|-------|------------------|-------------------|------------------------------|
| **Administración** | `/admin` y `/admin/:tab` | `frontend/src/pages/AdminDashboard.tsx` | Barra horizontal scrollable de tabs (`activeTab`) + subtabs internos. Cada módulo complejo vive en su componente dedicado (`ComerciosAdmin`, `BolsaAdminTab`, `EmpresasAdmin`, etc.). |
| **Chofer** | `/chofer/*` | `frontend/src/pages/ChoferDashboard.tsx` | Grid `grid-cols-2 sm:grid-cols-3` de tarjetas en `/chofer` + sub-rutas `<Routes>` (`/chofer/<modulo>`) que renderizan páginas wrapper en `frontend/src/pages/chofer/*Page.tsx` con botón `Volver al Panel`. |
| **Socios / Pasajeros** | `/cliente` | `frontend/src/pages/ClienteDashboard.tsx` | Barra horizontal scrollable con `snap-x snap-mandatory` y estado `activeTab` (`'pedir' \| 'mis_viajes' \| 'perfil' \| 'empresa' \| 'carnet' \| 'familia' \| 'negocio' \| 'flota'`). Soporta `esTitular`, Carnet Socio VIP y beneficios. |
| **Comercio** | `/comercio` | `frontend/src/pages/ComercioDashboard.tsx` | Panel independiente para comercios adheridos. |

---

## 4. Sistema de Diseño (UI/UX)

Definido en `frontend/src/index.css` y aplicado consistentemente en los dashboards:

### Paleta y Tokens Visuales
- **Fondo base (Dark-first)**: `#030712` (`--color-ubi-bg`).
- **Azul profundo**: `#071B4D` (`--color-ubi-deep`).
- **Azul eléctrico (primario / CTAs / tab activo)**: `#0D6EFD` (`--color-ubi-electric`) con glow `shadow-[0_0_15px_rgba(13,110,253,0.3)]`.
- **Cian acento (badges / highlights)**: `#00D4FF` (`--color-ubi-cyan`).
- **Superficie Glassmorphism**: clase `.glass-panel` (`rgba(10, 20, 60, 0.85)`, `backdrop-filter: blur(12px)`, borde `rgba(255, 255, 255, 0.12)`).
- **Texto secundario**: `#C7D2FE` / `text-zinc-400`.
- **Estados semánticos**:
  - Éxito / Activo / Precio: `emerald-400` / `emerald-500`
  - Alerta / Pendiente: `amber-400` / `yellow-400`
  - Error / Bloqueo / Cancelado: `red-500` / `rose-400`
  - Turismo (acento sugerido para diferenciarlo visualmente sin romper identidad UBI): `teal-400` / `cyan-400` combinado con el azul UBI `#0D6EFD`.

### Tipografía y Estética
- Fuente: `'Inter', 'Poppins', 'Manrope', system-ui`.
- Títulos principales: `font-black tracking-tight` (o `tracking-tighter`).
- Labels / chips / badges: `text-[10px]` o `text-xs font-black uppercase tracking-widest`.
- Bordes redondeados pronunciados: `rounded-2xl` en cards/botones/inputs y `rounded-[2rem]` en contenedores principales.
- Transiciones suaves con `animate-in fade-in slide-in-from-bottom-4 duration-300` y feedback táctil `active:scale-95`.

### Reglas Críticas de Diseño y Compatibilidad
1. **Mobile-first + Capacitor Safe Areas**:
   - Usar siempre contenedores responsivos (`form-grid`, `overflow-x-auto`, `min-w-0`), evitar desbordes horizontales (`overflow-x-hidden`).
   - Respetar `.safe-pt`, `.safe-pb` y botones `shrink-0` (`.tab-btn`).
2. **Modo Claro (`.light-theme`) — MUY IMPORTANTE**:
   - UBI implementa el modo claro mediante `filter: invert(1) hue-rotate(180deg)` sobre `<html>`.
   - Las etiquetas `<img>`, `<video>`, `<iframe>`, `.leaflet-container` y cualquier elemento con clase `.no-invert` se reinvierten automáticamente para conservar colores reales.
   - **Regla obligatoria para Turismo**: Mostrar fotografías de destinos/paquetes SIEMPRE con elementos `<img>` reales (nunca con CSS `background-image`), para que las fotos no se vean con colores invertidos en modo claro.
3. **Optimización y Subida de Imágenes (Storage)**:
   - Toda subida de fotos desde el frontend debe pasar por `optimizeUpload(file, 'banner' | 'product')` (`frontend/src/utils/uploadOptimizer.ts`) y enviarse a un **endpoint FastAPI (`UploadFile`)** (ej. `POST /api/v1/turismo/upload-imagen`, como hacen `chofer.py` y `cliente.py`).
   - **No** subir directo desde el navegador a buckets con políticas RLS que dependan de `public.get_auth_rol()` (porque el JWT estándar de Supabase no incluye el claim `rol` en el nivel raíz).
4. **Regla CSS global de inputs (`index.css`) y Switches (Tailwind v4)**:
   - En Tailwind CSS v4, las reglas CSS no envueltas en `@layer` en `frontend/src/index.css` tienen mayor prioridad que las utilidades (`w-4`, `w-5`).
   - `index.css` aplica `width: 100%` solo a `input:not([type="checkbox"]):not([type="radio"]), select`, y `width: auto` a checkboxes/radios.
   - Para opciones booleanas en cards/formularios, preferir siempre **Toggle Switches con `<button type="button" role="switch">`** y `flex-1 min-w-0` en el bloque de texto (evita aplastamiento vertical en Web y Android).

---

## 5. Convenciones Técnicas y Trampas Conocidas (Do's & Don'ts)

- **Auth Token en Web y Android**: Usar siempre la instancia `api` de `frontend/src/services/api.ts` (prioriza `localStorage.getItem('sb-access-token')` con fallback a `sessionStorage`). **No** leer únicamente `sessionStorage` en componentes nuevos.
- **Multi-tenancy obligatorio**: Toda tabla nueva debe incluir `organizacion_id UUID NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE` y filtrar por `org_id` tanto en FastAPI como en políticas RLS.
- **PostgREST FK ambiguas (`PGRST201`)**: Si una tabla tiene 2 o más FKs hacia `usuarios` (ej. `cliente_id`, `aprobado_por`), especificar siempre el constraint explícito en los `.select()` de Supabase (ej. `cliente:usuarios!turismo_solicitudes_cliente_id_fkey(nombre, telefono)`).
- **Estados limpios desde el día 1**: A diferencia de la tabla `viajes` (que heredó mezcla español/inglés documentada en `docs/UBI_INTEGRAL_AUDITORIA_FUNCIONAL.md`), toda tabla nueva debe usar **estados en minúsculas en español** con `CHECK constraint` explícito (patrón de `bolsa_empleos`).
- **Sin duplicar lógica en dashboards gigantes**: `AdminDashboard.tsx` (1200+ líneas) y `ClienteDashboard.tsx` (1900+ líneas) ya son extensos. Todo módulo nuevo debe vivir en su propia carpeta `frontend/src/components/turismo/` y montarse limpiamente en los 3 dashboards.
- **No bloquear el GPS del chofer**: En `ChoferDashboard.tsx`, la pestaña Turismo debe ser una sub-ruta `/chofer/turismo` igual que `/chofer/bolsa`, sin desmontar ni interferir con los `useEffect` de `watchIdRef` / `BackgroundGeolocation` del dashboard padre.

---

## 6. Especificación del Módulo: Pestaña **Turismo**

### 6.1 Verificación de Viabilidad
**Estado: 100% VIABLE.** La arquitectura actual soporta la incorporación de **Turismo** en los tres paneles sin refactors disruptivos:
- **Admin** ya cuenta con sistema de pestañas extensible + subtabs + soporte `/admin/:tab`.
- **Chofer** ya cuenta con grid modular con badges + sub-rutas `/chofer/*` + estructura `pages/chofer/*Page.tsx`.
- **Socios / Pasajeros** ya cuenta con tabs horizontales scrollables + datos de Carnet Socio VIP + Google Maps + Mercado Pago + contacto WhatsApp.
- **Backend** ya cuenta con FastAPI modular, guards por rol, Evolution API (WhatsApp) y Bot IA que ya contempla `"Turismo y pesca"`.
- **Supabase** ya soporta nuevas tablas con RLS multi-org y buckets de Storage para imágenes.

---

### 6.2 Capacidades por Panel

#### A. Panel de Administración (`/admin/turismo` — `TurismoAdminTab.tsx`)
Sub-pestañas recomendadas:
1. **Configuración General** (control total de la función):
   - Switch maestro: **Activar/Desactivar módulo Turismo** para la organización.
   - Visibilidad granular por panel: mostrar en **Panel Pasajeros/Socios** y/o **Panel Choferes**.
   - Porcentaje de **descuento exclusivo para Socios activos/VIP** (integrado con `socioActivo` / Carnet Socio).
   - Reglas operativas: comisión de chofer en viajes turísticos (%), porcentaje de seña sugerida (%), modo de asignación (`manual_admin` | `postulacion_choferes` | `ambos`), horas mínimas de anticipación para reservar.
   - Contacto de coordinación turística (número de WhatsApp y mensaje plantilla).
   - Categorías habilitadas (ej. `Pesca Deportiva`, `Esteros / Naturaleza`, `City Tour`, `Playas y Costanera`, `Interior Provincial`, `Hotel / Aeropuerto`, `Personalizado`).
2. **Catálogo de Paquetes y Destinos (CRUD)**:
   - Alta, edición, activación/pausado y ordenamiento de paquetes turísticos.
   - Campos: título, categoría, subtítulo/resumen, descripción e itinerario, punto de salida/destino (con `lat`/`lng` opcional para mapa), duración estimada, capacidad máxima de pasajeros, incluye espera / ida y vuelta / peajes, modalidad de precio (`fijo`, `por_persona`, `a_cotizar`), precio base, imagen principal/galería (subida optimizada con `uploadOptimizer.ts`), destacado.
3. **Solicitudes y Reservas Turísticas**:
   - Bandeja de solicitudes enviadas por pasajeros/socios con filtro por estado (`pendiente`, `cotizada`, `confirmada`, `asignada`, `en_curso`, `finalizada`, `cancelada`).
   - Revisar detalles (pasajeros, fecha/hora, equipaje/cañas/heladera, observaciones, si aplica descuento socio).
   - Confirmar/cotizar precio final, asignar chofer habilitado (o aprobar postulación de un chofer), cancelar o marcar finalizada.
   - Botón directo para notificar por WhatsApp (vía Evolution API o link `wa.me`).
4. **Choferes Habilitados para Turismo**:
   - Listado de choferes de la organización con toggle **Habilitado para Turismo**, tipo de vehículo/capacidad/baúl (ej. sedán, SUV, camioneta/lancha-tráiler, combi) y notas (ej. conoce rutas de pesca / bilingüe).

#### B. Panel de Socios / Pasajeros (`ClienteDashboard.tsx` → tab `'turismo'` — `TurismoClienteTab.tsx`)
- La pestaña **Turismo** aparece solo si `turismo_config.activo && turismo_config.visible_pasajeros` es `true`.
- **Explorar Catálogo**:
  - Filtros rápidos por categoría (Pesca, Esteros, City Tour, Interior, etc.).
  - Tarjetas visuales estilo UBI (`glass-panel`, `<img>` reales con `object-cover`, badge de categoría, duración, capacidad, precio y **badge de descuento Socio VIP** calculado automáticamente si el usuario es socio activo).
- **Detalle del Paquete + Solicitud de Reserva / Cotización**:
  - Vista de detalle con itinerario, qué incluye, mapa opcional si hay coordenadas.
  - Formulario de solicitud: fecha, hora, cantidad de pasajeros, punto de retiro (reutilizando `AddressSelector` o dirección manual), notas/equipaje especial (ej. equipo de pesca, valijas grandes), opción **"Viaje turístico a medida"** (cuando el destino no está en el catálogo).
- **Mis Reservas Turísticas**:
  - Historial y estado en tiempo real de las solicitudes del pasajero/socio, datos del chofer asignado (foto, vehículo, patente), botón para cancelar (si aún está pendiente) y opción de contacto directo con coordinación turística.

#### C. Panel de Chofer (`ChoferDashboard.tsx` → `/chofer/turismo` — `TurismoPage.tsx` + `TurismoChoferTab.tsx`)
- La tarjeta **Turismo** aparece en el grid principal solo si `turismo_config.activo && turismo_config.visible_choferes` es `true` (con badge numérico para oportunidades/asignaciones activas).
- **Si el chofer aún no está habilitado para Turismo**:
  - Muestra pantalla informativa elegante explicando los requisitos para habilitarse y un botón para solicitar habilitación / contactar a Administración.
- **Si el chofer está habilitado**:
  1. **Oportunidades Disponibles** (si Admin habilitó `postulacion_choferes` o `ambos`): viajes turísticos confirmados sin chofer asignado, mostrando destino, fecha/hora, pasajeros, equipamiento y ganancia estimada del chofer, con botón **"Postularme"**.
  2. **Mis Viajes Turísticos Asignados**: agenda cronológica de traslados turísticos confirmados a su nombre, con datos de retiro, itinerario, pasajeros, observaciones y acciones de estado (`iniciar` → `finalizar`) + abrir navegación en Google Maps.
  3. **Catálogo de Referencia**: vista de solo lectura de los paquetes activos y tarifas turísticas vigentes de la organización.

---

### 6.3 Modelo de Datos Propuesto (Supabase / PostgreSQL)

Nueva migración: `supabase/migrations/YYYYMMDDHHMMSS_modulo_turismo.sql`

```sql
-- 1. Configuración por organización (1 fila por organizacion_id)
CREATE TABLE IF NOT EXISTS public.turismo_config (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organizacion_id         UUID NOT NULL UNIQUE REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    activo                  BOOLEAN NOT NULL DEFAULT false,
    visible_pasajeros       BOOLEAN NOT NULL DEFAULT true,
    visible_choferes        BOOLEAN NOT NULL DEFAULT true,
    modo_asignacion         TEXT NOT NULL DEFAULT 'ambos'
                            CHECK (modo_asignacion IN ('manual_admin', 'postulacion_choferes', 'ambos')),
    descuento_socio_pct     NUMERIC(5,2) NOT NULL DEFAULT 0,
    comision_chofer_pct     NUMERIC(5,2) NOT NULL DEFAULT 15,
    sena_porcentaje         NUMERIC(5,2) NOT NULL DEFAULT 30,
    anticipacion_min_horas  INTEGER NOT NULL DEFAULT 4,
    whatsapp_contacto       TEXT,
    mensaje_bienvenida      TEXT,
    politica_cancelacion    TEXT,
    categorias_activas      JSONB NOT NULL DEFAULT '["Pesca Deportiva","Esteros y Naturaleza","City Tour","Playas y Costanera","Interior Provincial","Hotel / Aeropuerto"]'::jsonb,
    updated_by              UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Catálogo de paquetes / destinos turísticos
CREATE TABLE IF NOT EXISTS public.turismo_paquetes (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
    duracion_estimada       TEXT,          -- Ej: "Medio día (4 hs)", "Jornada completa"
    capacidad_max           INTEGER NOT NULL DEFAULT 4,
    tipo_precio             TEXT NOT NULL DEFAULT 'fijo'
                            CHECK (tipo_precio IN ('fijo', 'por_persona', 'a_cotizar')),
    precio_base             NUMERIC(12,2) NOT NULL DEFAULT 0,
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

-- 3. Habilitación de choferes para servicios turísticos
CREATE TABLE IF NOT EXISTS public.turismo_choferes (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organizacion_id         UUID NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    chofer_id               UUID NOT NULL UNIQUE REFERENCES public.choferes(id) ON DELETE CASCADE,
    habilitado              BOOLEAN NOT NULL DEFAULT false,
    tipo_vehiculo           TEXT,          -- Ej: "Sedán", "SUV", "Camioneta 4x4", "Combi"
    capacidad_pasajeros     INTEGER NOT NULL DEFAULT 4,
    acepta_equipo_pesca     BOOLEAN NOT NULL DEFAULT false,
    idiomas                 TEXT,
    notas_admin             TEXT,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Solicitudes / Reservas turísticas
CREATE TABLE IF NOT EXISTS public.turismo_solicitudes (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
    cantidad_pasajeros      INTEGER NOT NULL DEFAULT 1,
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

-- 5. Postulaciones de choferes a solicitudes turísticas (opcional según modo_asignacion)
CREATE TABLE IF NOT EXISTS public.turismo_postulaciones (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organizacion_id         UUID NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
    solicitud_id            UUID NOT NULL REFERENCES public.turismo_solicitudes(id) ON DELETE CASCADE,
    chofer_id               UUID NOT NULL REFERENCES public.choferes(id) ON DELETE CASCADE,
    mensaje                 TEXT,
    estado                  TEXT NOT NULL DEFAULT 'pendiente'
                            CHECK (estado IN ('pendiente','aprobada','rechazada')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_turismo_postulacion UNIQUE (solicitud_id, chofer_id)
);
```

- **Storage**: crear bucket público `turismo_media` con políticas de escritura solo para `admin`/`superadmin` y lectura pública autenticada.
- **RLS**: habilitar RLS en las 5 tablas aislando siempre por `organizacion_id = public.get_current_organizacion_id()` y permisos estrictos por rol.

---

### 6.4 Arquitectura Backend Propuesta (`backend/app/api/v1/endpoints/turismo.py`)

Registrar en `backend/app/api/v1/router.py`:
```python
api_router.include_router(turismo.router, prefix="/turismo", tags=["Turismo"])
```

Endpoints planificados:
- **Configuración**:
  - `GET /api/v1/turismo/config` (`get_current_user`) — devuelve config de la org (crea defaults en memoria si aún no existe fila).
  - `PUT /api/v1/turismo/config` (`get_current_admin`) — upsert de configuración de Turismo.
- **Catálogo de Paquetes**:
  - `GET /api/v1/turismo/paquetes` (`get_current_user`) — activos para pasajeros/choferes; todos (`include_inactive=true`) para admin.
  - `POST /api/v1/turismo/paquetes` (`get_current_admin`)
  - `PUT /api/v1/turismo/paquetes/{paquete_id}` (`get_current_admin`)
  - `DELETE /api/v1/turismo/paquetes/{paquete_id}` (`get_current_admin`)
- **Solicitudes (Pasajero / Socio)**:
  - `POST /api/v1/turismo/solicitudes` (`get_current_cliente`) — calcula descuento socio desde backend (nunca confiar solo en el cliente).
  - `GET /api/v1/turismo/mis-solicitudes` (`get_current_cliente`)
  - `POST /api/v1/turismo/solicitudes/{solicitud_id}/cancelar` (`get_current_cliente`)
- **Operación Chofer**:
  - `GET /api/v1/turismo/chofer/estado` (`get_current_chofer`) — verifica si está habilitado.
  - `GET /api/v1/turismo/chofer/oportunidades` (`get_current_chofer`) — solicitudes `confirmada` sin chofer asignado.
  - `POST /api/v1/turismo/chofer/solicitudes/{solicitud_id}/postular` (`get_current_chofer`)
  - `GET /api/v1/turismo/chofer/mis-viajes` (`get_current_chofer`) — solicitudes asignadas al chofer.
  - `POST /api/v1/turismo/chofer/solicitudes/{solicitud_id}/estado` (`get_current_chofer`) — transiciones `asignada -> en_curso -> finalizada`.
- **Gestión Admin**:
  - `GET /api/v1/turismo/admin/solicitudes` (`get_current_admin`) — incluye postulaciones y datos de cliente/chofer.
  - `PUT /api/v1/turismo/admin/solicitudes/{solicitud_id}` (`get_current_admin`) — cotizar, confirmar, asignar chofer, cambiar estado.
  - `GET /api/v1/turismo/admin/choferes` (`get_current_admin`)
  - `PUT /api/v1/turismo/admin/choferes/{chofer_id}` (`get_current_admin`) — habilitar/deshabilitar chofer y características de vehículo.

---

### 6.5 Estructura de Archivos Frontend Propuesta

```text
frontend/src/
├── types/
│   └── turismo.ts                      # Interfaces TypeScript (TurismoConfig, TurismoPaquete, TurismoSolicitud, etc.)
├── services/
│   └── turismoApi.ts                   # Funciones axios usando `api` de ./api.ts
├── components/
│   └── turismo/
│       ├── TurismoAdminTab.tsx         # Panel Admin (subtabs: Config, Paquetes, Solicitudes, Choferes)
│       ├── TurismoClienteTab.tsx       # Panel Socios/Pasajeros (Catálogo, Detalle/Reserva, Mis Reservas)
│       ├── TurismoChoferTab.tsx        # Panel Chofer (Oportunidades, Mis Viajes, Catálogo)
│       └── TurismoPaqueteCard.tsx      # Tarjeta visual reutilizable (glass-panel + <img> real)
└── pages/
    └── chofer/
        └── TurismoPage.tsx             # Wrapper de sub-ruta /chofer/turismo (patrón BolsaPage.tsx)
```

Puntos exactos de integración en dashboards existentes:
1. `frontend/src/pages/AdminDashboard.tsx`: agregar `{ id: 'turismo', icon: Compass, label: 'Turismo' }` en el array de tabs (~línea 465) y `{activeTab === "turismo" && <TurismoAdminTab />}` (~línea 610).
2. `frontend/src/pages/ChoferDashboard.tsx`: consultar `turismo_config`, agregar condicionalmente `{ id: 'turismo', icon: Compass, label: 'Turismo', badge: ..., color: 'text-teal-400' }` al grid (~línea 668) y `<Route path="turismo" element={<TurismoPage />} />` (~línea 765).
3. `frontend/src/pages/ClienteDashboard.tsx`: extender tipo `activeTab` con `'turismo'`, consultar `turismo_config`, agregar condicionalmente `{ id: 'turismo', label: 'Turismo', icon: Compass }` al array de tabs (~línea 818) y renderizar `{activeTab === 'turismo' && <TurismoClienteTab esSocioVip={socioActivo && cumpleMinimoViajes} />}`.

---

## 7. Estado de Implementación del Módulo Turismo

- **Fase 1 (Base de Datos y Storage — Implementada)**: Migración creada en `supabase/migrations/20261210193000_modulo_turismo.sql` (tablas `turismo_config`, `turismo_paquetes`, `turismo_choferes`, `turismo_solicitudes`, `turismo_postulaciones`, índices, políticas RLS multi-org y bucket `turismo_media`).
- **Fase 2 (Backend API — Implementada)**: Endpoints en `backend/app/api/v1/endpoints/turismo.py` registrados bajo `/api/v1/turismo` en `backend/app/api/v1/router.py`, con soporte de notificaciones WhatsApp vía `evolution.py` y verificación server-side de Socio VIP.
- **Fase 3 (Panel Admin — Implementada)**: `frontend/src/components/turismo/TurismoAdminTab.tsx` integrado en `AdminDashboard.tsx` (`/admin/turismo`) con subtabs de Configuración, Paquetes (con subida optimizada WebP), Solicitudes y Choferes Habilitados.
- **Fase 4 (Panel Pasajeros/Socios y Panel Chofer — Implementada)**:
  - `TurismoClienteTab.tsx` integrado en `ClienteDashboard.tsx` (visible según `turismo_config.activo && visible_pasajeros`, con descuento Socio VIP automático, reservas y viajes a medida).
  - `TurismoChoferTab.tsx` + `pages/chofer/TurismoPage.tsx` integrado en `ChoferDashboard.tsx` (`/chofer/turismo`, visible según `turismo_config.activo && visible_choferes`, con badge de oportunidades/asignaciones, solicitud de habilitación, postulaciones y avance de estado).
- **Fase 5 (Evolución Opcional — Pendiente)**: Conectar el Bot de WhatsApp (`bot.py` opción `5️⃣ Turismo y pesca`) para consultar `turismo_paquetes` en vivo e integrar cobro de señas con Mercado Pago (`payments.py`).
