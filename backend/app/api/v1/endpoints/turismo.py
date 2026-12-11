import io
import logging
import os
import uuid
from datetime import date, datetime, time, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile
from PIL import Image
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.evolution import send_whatsapp_message
from app.core.security import (
    get_current_admin,
    get_current_chofer,
    get_current_cliente,
    get_current_user,
    has_role,
)
from app.db.supabase import supabase

router = APIRouter()
logger = logging.getLogger(__name__)

DEFAULT_CATEGORIAS = [
    "Pesca Deportiva",
    "Esteros y Naturaleza",
    "City Tour",
    "Playas y Costanera",
    "Interior Provincial",
    "Hotel / Aeropuerto",
]


def _default_config(org_id: Optional[str]) -> Dict[str, Any]:
    return {
        "id": None,
        "organizacion_id": org_id,
        "activo": False,
        "visible_pasajeros": True,
        "visible_choferes": True,
        "modo_asignacion": "ambos",
        "descuento_socio_pct": 0.0,
        "comision_chofer_pct": 15.0,
        "sena_porcentaje": 30.0,
        "anticipacion_min_horas": 4,
        "whatsapp_contacto": None,
        "mensaje_bienvenida": "Traslados privados y experiencias turísticas con choferes habilitados.",
        "politica_cancelacion": "Cancelación sin cargo hasta 12 horas antes de la salida.",
        "categorias_activas": DEFAULT_CATEGORIAS,
    }


def _get_or_default_config(org_id: str) -> Dict[str, Any]:
    try:
        res = (
            supabase.table("turismo_config")
            .select("*")
            .eq("organizacion_id", org_id)
            .limit(1)
            .execute()
        )
        if res.data:
            return res.data[0]
    except Exception as e:
        logger.warning(f"[TURISMO] No se pudo consultar turismo_config (¿migración pendiente?): {e}")
    return _default_config(org_id)


def _get_chofer_row(user_id: str, org_id: str) -> Optional[Dict[str, Any]]:
    res = (
        supabase.table("choferes")
        .select("id, usuario_id, vehiculo, patente, organizacion_id")
        .eq("usuario_id", user_id)
        .eq("organizacion_id", org_id)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else None


def _is_user_socio_vip(user_id: str) -> bool:
    """Verifica si el usuario es Socio VIP activo (misma lógica de socios.py)."""
    try:
        user_res = (
            supabase.table("usuarios")
            .select("es_socio")
            .eq("id", user_id)
            .limit(1)
            .execute()
        )
        if not user_res.data or not user_res.data[0].get("es_socio", False):
            return False

        qa_enabled = os.environ.get("ENABLE_QA_BENEFICIOS", "false").lower() == "true"
        if qa_enabled:
            return True

        v_resp = (
            supabase.table("viajes")
            .select("id", count="exact")
            .eq("cliente_id", user_id)
            .in_("estado", ["FINALIZADO", "FINISHED"])
            .execute()
        )
        viajes_completados = v_resp.count if v_resp.count else 0
        return viajes_completados >= 5
    except Exception as e:
        logger.warning(f"[TURISMO] Error verificando estado socio VIP: {e}")
        return False


def _notify_whatsapp_bg(background_tasks: BackgroundTasks, phone: Optional[str], message: str) -> None:
    if not phone or not settings.EVOLUTION_URL or not settings.EVOLUTION_API_KEY:
        return
    background_tasks.add_task(send_whatsapp_message, settings.EVOLUTION_INSTANCE, phone, message)


# ============================================================================
# SCHEMAS PYDANTIC
# ============================================================================


class TurismoConfigUpdate(BaseModel):
    activo: bool = False
    visible_pasajeros: bool = True
    visible_choferes: bool = True
    modo_asignacion: str = Field(default="ambos", pattern="^(manual_admin|postulacion_choferes|ambos)$")
    descuento_socio_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    comision_chofer_pct: float = Field(default=15.0, ge=0.0, le=100.0)
    sena_porcentaje: float = Field(default=30.0, ge=0.0, le=100.0)
    anticipacion_min_horas: int = Field(default=4, ge=0)
    whatsapp_contacto: Optional[str] = None
    mensaje_bienvenida: Optional[str] = None
    politica_cancelacion: Optional[str] = None
    categorias_activas: List[str] = Field(default_factory=lambda: list(DEFAULT_CATEGORIAS))


class TurismoPaquetePayload(BaseModel):
    titulo: str = Field(min_length=2, max_length=160)
    categoria: str = Field(min_length=2, max_length=80)
    subtitulo: Optional[str] = None
    descripcion: Optional[str] = None
    itinerario: Optional[str] = None
    origen_sugerido: Optional[str] = None
    destino_nombre: str = Field(min_length=2, max_length=160)
    destino_lat: Optional[float] = None
    destino_lng: Optional[float] = None
    duracion_estimada: Optional[str] = None
    capacidad_max: int = Field(default=4, ge=1, le=50)
    tipo_precio: str = Field(default="fijo", pattern="^(fijo|por_persona|a_cotizar)$")
    precio_base: float = Field(default=0.0, ge=0.0)
    incluye_espera: bool = False
    incluye_ida_vuelta: bool = True
    incluye_peajes: bool = False
    imagen_url: Optional[str] = None
    galeria_urls: List[str] = Field(default_factory=list)
    destacado: bool = False
    activo: bool = True
    orden: int = 0


class TurismoSolicitudCreate(BaseModel):
    paquete_id: Optional[UUID] = None
    es_personalizado: bool = False
    titulo_servicio: Optional[str] = None
    fecha_salida: date
    hora_salida: time
    punto_retiro: str = Field(min_length=3, max_length=250)
    punto_retiro_lat: Optional[float] = None
    punto_retiro_lng: Optional[float] = None
    destino_texto: Optional[str] = None
    cantidad_pasajeros: int = Field(default=1, ge=1, le=50)
    requiere_equipaje_extra: bool = False
    observaciones: Optional[str] = None


class TurismoSolicitudCancel(BaseModel):
    motivo_cancelacion: Optional[str] = None


class TurismoPostulacionCreate(BaseModel):
    mensaje: Optional[str] = None


class TurismoChoferEstadoUpdate(BaseModel):
    estado: str = Field(pattern="^(en_curso|finalizada)$")


class TurismoSolicitudAdminUpdate(BaseModel):
    estado: Optional[str] = Field(
        default=None,
        pattern="^(pendiente|cotizada|confirmada|asignada|en_curso|finalizada|cancelada)$",
    )
    precio_final: Optional[float] = Field(default=None, ge=0.0)
    chofer_id: Optional[UUID] = None
    motivo_cancelacion: Optional[str] = None
    observaciones: Optional[str] = None
    notificar_whatsapp: bool = True


class TurismoChoferAdminUpdate(BaseModel):
    habilitado: bool
    tipo_vehiculo: Optional[str] = None
    capacidad_pasajeros: int = Field(default=4, ge=1, le=50)
    acepta_equipo_pesca: bool = False
    idiomas: Optional[str] = None
    notas_admin: Optional[str] = None


class TurismoChoferHabilitacionRequest(BaseModel):
    tipo_vehiculo: Optional[str] = None
    capacidad_pasajeros: int = Field(default=4, ge=1, le=50)
    acepta_equipo_pesca: bool = False
    idiomas: Optional[str] = None


# ============================================================================
# 1. CONFIGURACIÓN GENERAL
# ============================================================================


@router.get("/config")
def get_turismo_config(claims: Dict[str, Any] = Depends(get_current_user)):
    """Obtiene la configuración del módulo Turismo para la organización del usuario."""
    org_id = claims.get("organizacion_id")
    if not org_id:
        return _default_config(None)
    return _get_or_default_config(org_id)


@router.put("/config")
def upsert_turismo_config(
    data: TurismoConfigUpdate,
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """Crea o actualiza la configuración del módulo Turismo para la organización."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")
    if not org_id:
        raise HTTPException(status_code=400, detail="Usuario sin organización asignada.")

    payload = data.model_dump()
    payload["organizacion_id"] = org_id
    payload["updated_by"] = user_id
    payload["updated_at"] = datetime.now(timezone.utc).isoformat()

    res = (
        supabase.table("turismo_config")
        .upsert(payload, on_conflict="organizacion_id")
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=500, detail="No se pudo guardar la configuración de Turismo.")
    return res.data[0]


# ============================================================================
# 2. CATÁLOGO DE PAQUETES Y DESTINOS
# ============================================================================


@router.get("/paquetes")
def list_paquetes(
    include_inactive: bool = Query(default=False),
    categoria: Optional[str] = Query(default=None),
    claims: Dict[str, Any] = Depends(get_current_user),
):
    """Lista paquetes turísticos de la organización. Solo admin puede ver inactivos."""
    org_id = claims.get("organizacion_id")
    if not org_id:
        return []

    is_admin = has_role(claims, "admin") or has_role(claims, "superadmin")
    query = supabase.table("turismo_paquetes").select("*").eq("organizacion_id", org_id)

    if not (include_inactive and is_admin):
        query = query.eq("activo", True)
    if categoria and categoria != "Todos":
        query = query.eq("categoria", categoria)

    res = (
        query.order("destacado", desc=True)
        .order("orden", desc=False)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data or []


@router.post("/paquetes")
def create_paquete(
    data: TurismoPaquetePayload,
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """Crea un nuevo paquete o destino turístico."""
    org_id = claims.get("organizacion_id")
    payload = data.model_dump()
    payload["organizacion_id"] = org_id

    res = supabase.table("turismo_paquetes").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="No se pudo crear el paquete turístico.")
    return res.data[0]


@router.put("/paquetes/{paquete_id}")
def update_paquete(
    paquete_id: UUID,
    data: TurismoPaquetePayload,
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """Actualiza un paquete o destino turístico existente."""
    org_id = claims.get("organizacion_id")
    payload = data.model_dump()
    payload["updated_at"] = datetime.now(timezone.utc).isoformat()

    res = (
        supabase.table("turismo_paquetes")
        .update(payload)
        .eq("id", str(paquete_id))
        .eq("organizacion_id", org_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Paquete turístico no encontrado.")
    return res.data[0]


@router.delete("/paquetes/{paquete_id}")
def delete_paquete(
    paquete_id: UUID,
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """Elimina un paquete turístico."""
    org_id = claims.get("organizacion_id")
    res = (
        supabase.table("turismo_paquetes")
        .delete()
        .eq("id", str(paquete_id))
        .eq("organizacion_id", org_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Paquete turístico no encontrado.")
    return {"status": "deleted", "id": str(paquete_id)}


@router.post("/upload-imagen")
async def upload_imagen_turismo(
    imagen: UploadFile = File(...),
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """
    Sube y optimiza una imagen de portada para paquetes turísticos al bucket 'turismo_media'
    usando las credenciales de servicio del backend (evita bloqueos RLS del navegador).
    """
    org_id = claims.get("organizacion_id") or "general"

    file_bytes = await imagen.read()
    file_size_mb = len(file_bytes) / (1024 * 1024)
    if file_size_mb > 8:
        raise HTTPException(status_code=400, detail="La imagen excede el límite máximo de 8 MB.")

    try:
        img = Image.open(io.BytesIO(file_bytes))
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")

        max_width = 1400
        if img.width > max_width:
            ratio = max_width / img.width
            new_height = int(img.height * ratio)
            img = img.resize((max_width, new_height), Image.Resampling.LANCZOS)

        out_io = io.BytesIO()
        img.save(out_io, format="WEBP", quality=82)
        out_bytes = out_io.getvalue()
    except Exception as e:
        logger.error(f"[TURISMO] Error procesando imagen: {e}")
        raise HTTPException(
            status_code=400,
            detail="No se pudo procesar la imagen. Verificá que sea JPG, PNG o WEBP válido.",
        )

    file_name = f"{org_id}/{uuid.uuid4()}.webp"
    try:
        supabase.storage.from_("turismo_media").upload(
            file_name,
            out_bytes,
            {"cache-control": "public, max-age=31536000", "content-type": "image/webp"},
        )
    except Exception as e:
        logger.error(f"[TURISMO] Error subiendo a Storage 'turismo_media': {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error al guardar la imagen en Storage ('turismo_media'): {str(e)}",
        )

    file_url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/public/turismo_media/{file_name}"
    return {"imagen_url": file_url}


# ============================================================================
# 3. SOLICITUDES DE PASAJEROS / SOCIOS
# ============================================================================


@router.post("/solicitudes")
def create_solicitud(
    data: TurismoSolicitudCreate,
    background_tasks: BackgroundTasks,
    claims: Dict[str, Any] = Depends(get_current_cliente),
):
    """Crea una reserva o cotización turística desde el panel de Pasajeros/Socios."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")

    cfg = _get_or_default_config(org_id)
    if not cfg.get("activo") or not cfg.get("visible_pasajeros"):
        raise HTTPException(status_code=403, detail="El módulo Turismo no está habilitado actualmente.")

    paquete = None
    if data.paquete_id:
        p_res = (
            supabase.table("turismo_paquetes")
            .select("*")
            .eq("id", str(data.paquete_id))
            .eq("organizacion_id", org_id)
            .eq("activo", True)
            .limit(1)
            .execute()
        )
        if not p_res.data:
            raise HTTPException(status_code=404, detail="El paquete seleccionado no existe o no está activo.")
        paquete = p_res.data[0]
        if data.cantidad_pasajeros > int(paquete.get("capacidad_max", 4)):
            raise HTTPException(
                status_code=400,
                detail=f"Este paquete admite hasta {paquete['capacidad_max']} pasajeros.",
            )

    es_socio_vip = _is_user_socio_vip(user_id)
    descuento_pct = float(cfg.get("descuento_socio_pct") or 0.0) if es_socio_vip else 0.0

    precio_estimado: Optional[float] = None
    if paquete and paquete.get("tipo_precio") != "a_cotizar":
        base = float(paquete.get("precio_base") or 0.0)
        if paquete.get("tipo_precio") == "por_persona":
            base = base * data.cantidad_pasajeros
        precio_estimado = round(base * (1.0 - descuento_pct / 100.0), 2)

    titulo = data.titulo_servicio or (paquete["titulo"] if paquete else "Viaje Turístico a Medida")
    destino = data.destino_texto or (paquete["destino_nombre"] if paquete else None)
    if not destino:
        raise HTTPException(status_code=400, detail="Debés indicar el destino turístico.")

    insert_payload = {
        "organizacion_id": org_id,
        "paquete_id": str(data.paquete_id) if data.paquete_id else None,
        "cliente_id": user_id,
        "es_personalizado": data.es_personalizado or (data.paquete_id is None),
        "titulo_servicio": titulo,
        "fecha_salida": data.fecha_salida.isoformat(),
        "hora_salida": data.hora_salida.isoformat(),
        "punto_retiro": data.punto_retiro,
        "punto_retiro_lat": data.punto_retiro_lat,
        "punto_retiro_lng": data.punto_retiro_lng,
        "destino_texto": destino,
        "cantidad_pasajeros": data.cantidad_pasajeros,
        "requiere_equipaje_extra": data.requiere_equipaje_extra,
        "observaciones": data.observaciones,
        "es_socio_vip": es_socio_vip,
        "descuento_aplicado_pct": descuento_pct,
        "precio_estimado": precio_estimado,
        "estado": "pendiente",
    }

    res = supabase.table("turismo_solicitudes").insert(insert_payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="No se pudo registrar la solicitud turística.")

    solicitud = res.data[0]

    # Notificar por WhatsApp al coordinador turístico configurado (si existe)
    wa_coord = cfg.get("whatsapp_contacto")
    if wa_coord:
        msg = (
            f"🧭 *Nueva Solicitud Turismo UBI*\n"
            f"Servicio: {titulo}\n"
            f"Fecha: {data.fecha_salida.strftime('%d/%m/%Y')} {data.hora_salida.strftime('%H:%M')} hs\n"
            f"Retiro: {data.punto_retiro}\n"
            f"Destino: {destino}\n"
            f"Pasajeros: {data.cantidad_pasajeros}"
            f"{' (Equipaje/Pesca)' if data.requiere_equipaje_extra else ''}\n"
            f"{'⭐ Socio VIP (' + str(int(descuento_pct)) + '% OFF)' if es_socio_vip else ''}"
        )
        _notify_whatsapp_bg(background_tasks, wa_coord, msg)

    return solicitud


@router.get("/mis-solicitudes")
def get_mis_solicitudes(claims: Dict[str, Any] = Depends(get_current_cliente)):
    """Lista las reservas/solicitudes turísticas del pasajero autenticado."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")

    res = (
        supabase.table("turismo_solicitudes")
        .select(
            "*, paquete:turismo_paquetes(id, titulo, categoria, imagen_url, duracion_estimada), "
            "chofer:choferes(id, vehiculo, patente, usuarios(nombre, telefono))"
        )
        .eq("organizacion_id", org_id)
        .eq("cliente_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data or []


@router.post("/solicitudes/{solicitud_id}/cancelar")
def cancelar_solicitud_cliente(
    solicitud_id: UUID,
    body: TurismoSolicitudCancel,
    claims: Dict[str, Any] = Depends(get_current_cliente),
):
    """Permite al pasajero cancelar su solicitud si todavía no inició."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")

    check = (
        supabase.table("turismo_solicitudes")
        .select("id, estado")
        .eq("id", str(solicitud_id))
        .eq("organizacion_id", org_id)
        .eq("cliente_id", user_id)
        .limit(1)
        .execute()
    )
    if not check.data:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada.")

    estado_actual = check.data[0]["estado"]
    if estado_actual in ("en_curso", "finalizada", "cancelada"):
        raise HTTPException(
            status_code=400,
            detail=f"No se puede cancelar una solicitud en estado '{estado_actual}'.",
        )

    res = (
        supabase.table("turismo_solicitudes")
        .update(
            {
                "estado": "cancelada",
                "motivo_cancelacion": body.motivo_cancelacion or "Cancelado por el pasajero",
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("id", str(solicitud_id))
        .execute()
    )
    return res.data[0]


# ============================================================================
# 4. OPERACIÓN CHOFER
# ============================================================================


@router.get("/chofer/estado")
def get_chofer_turismo_estado(claims: Dict[str, Any] = Depends(get_current_chofer)):
    """Devuelve si el chofer está habilitado para Turismo + su perfil turístico + config."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")
    cfg = _get_or_default_config(org_id)

    chofer = _get_chofer_row(user_id, org_id)
    if not chofer:
        return {
            "habilitado": False,
            "solicitud_pendiente": False,
            "perfil": None,
            "config": cfg,
            "oportunidades_count": 0,
            "asignados_count": 0,
        }

    tc_res = (
        supabase.table("turismo_choferes")
        .select("*")
        .eq("chofer_id", chofer["id"])
        .limit(1)
        .execute()
    )
    perfil = tc_res.data[0] if tc_res.data else None
    habilitado = bool(perfil and perfil.get("habilitado"))

    oportunidades_count = 0
    asignados_count = 0
    if habilitado and cfg.get("activo") and cfg.get("visible_choferes"):
        if cfg.get("modo_asignacion") in ("postulacion_choferes", "ambos"):
            op_res = (
                supabase.table("turismo_solicitudes")
                .select("id", count="exact")
                .eq("organizacion_id", org_id)
                .eq("estado", "confirmada")
                .is_("chofer_id", "null")
                .execute()
            )
            oportunidades_count = op_res.count or 0

        asig_res = (
            supabase.table("turismo_solicitudes")
            .select("id", count="exact")
            .eq("organizacion_id", org_id)
            .eq("chofer_id", chofer["id"])
            .in_("estado", ["asignada", "en_curso"])
            .execute()
        )
        asignados_count = asig_res.count or 0

    return {
        "chofer_id": chofer["id"],
        "habilitado": habilitado,
        "solicitud_pendiente": bool(perfil and perfil.get("solicitud_pendiente")),
        "perfil": perfil,
        "config": cfg,
        "oportunidades_count": oportunidades_count,
        "asignados_count": asignados_count,
    }


@router.post("/chofer/solicitar-habilitacion")
def solicitar_habilitacion_chofer(
    data: TurismoChoferHabilitacionRequest,
    claims: Dict[str, Any] = Depends(get_current_chofer),
):
    """Permite a un chofer solicitar a Administración la habilitación para Turismo."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")
    chofer = _get_chofer_row(user_id, org_id)
    if not chofer:
        raise HTTPException(status_code=404, detail="Perfil de chofer no encontrado.")

    payload = {
        "organizacion_id": org_id,
        "chofer_id": chofer["id"],
        "solicitud_pendiente": True,
        "tipo_vehiculo": data.tipo_vehiculo or chofer.get("vehiculo"),
        "capacidad_pasajeros": data.capacidad_pasajeros,
        "acepta_equipo_pesca": data.acepta_equipo_pesca,
        "idiomas": data.idiomas,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    res = (
        supabase.table("turismo_choferes")
        .upsert(payload, on_conflict="chofer_id")
        .execute()
    )
    return res.data[0]


@router.get("/chofer/oportunidades")
def get_chofer_oportunidades(claims: Dict[str, Any] = Depends(get_current_chofer)):
    """Lista viajes turísticos confirmados sin chofer asignado para postularse."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")
    cfg = _get_or_default_config(org_id)

    if not cfg.get("activo") or not cfg.get("visible_choferes"):
        return []
    if cfg.get("modo_asignacion") == "manual_admin":
        return []

    chofer = _get_chofer_row(user_id, org_id)
    if not chofer:
        return []

    tc_res = (
        supabase.table("turismo_choferes")
        .select("habilitado")
        .eq("chofer_id", chofer["id"])
        .limit(1)
        .execute()
    )
    if not tc_res.data or not tc_res.data[0].get("habilitado"):
        raise HTTPException(status_code=403, detail="No estás habilitado para servicios turísticos.")

    sol_res = (
        supabase.table("turismo_solicitudes")
        .select("*, paquete:turismo_paquetes(id, titulo, categoria, duracion_estimada)")
        .eq("organizacion_id", org_id)
        .eq("estado", "confirmada")
        .is_("chofer_id", "null")
        .order("fecha_salida", desc=False)
        .order("hora_salida", desc=False)
        .execute()
    )
    oportunidades = sol_res.data or []

    # Marcar en cuáles ya se postuló este chofer
    post_res = (
        supabase.table("turismo_postulaciones")
        .select("solicitud_id, estado")
        .eq("chofer_id", chofer["id"])
        .execute()
    )
    post_map = {p["solicitud_id"]: p["estado"] for p in (post_res.data or [])}

    comision = float(cfg.get("comision_chofer_pct") or 15.0)
    for op in oportunidades:
        op["mi_postulacion_estado"] = post_map.get(op["id"])
        precio = op.get("precio_final") or op.get("precio_estimado")
        op["ganancia_estimada_chofer"] = (
            round(float(precio) * (1.0 - comision / 100.0), 2) if precio else None
        )

    return oportunidades


@router.post("/chofer/solicitudes/{solicitud_id}/postular")
def postular_chofer_turismo(
    solicitud_id: UUID,
    body: TurismoPostulacionCreate,
    claims: Dict[str, Any] = Depends(get_current_chofer),
):
    """Registra la postulación de un chofer habilitado a una solicitud turística confirmada."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")
    cfg = _get_or_default_config(org_id)

    if cfg.get("modo_asignacion") == "manual_admin":
        raise HTTPException(status_code=403, detail="La administración solo permite asignación manual.")

    chofer = _get_chofer_row(user_id, org_id)
    if not chofer:
        raise HTTPException(status_code=404, detail="Perfil de chofer no encontrado.")

    tc_res = (
        supabase.table("turismo_choferes")
        .select("habilitado")
        .eq("chofer_id", chofer["id"])
        .limit(1)
        .execute()
    )
    if not tc_res.data or not tc_res.data[0].get("habilitado"):
        raise HTTPException(status_code=403, detail="Debés estar habilitado para Turismo.")

    sol = (
        supabase.table("turismo_solicitudes")
        .select("id, estado, chofer_id")
        .eq("id", str(solicitud_id))
        .eq("organizacion_id", org_id)
        .limit(1)
        .execute()
    )
    if not sol.data:
        raise HTTPException(status_code=404, detail="Solicitud turística no encontrada.")
    if sol.data[0]["estado"] != "confirmada" or sol.data[0]["chofer_id"] is not None:
        raise HTTPException(status_code=409, detail="Esta solicitud ya no acepta postulaciones.")

    try:
        res = (
            supabase.table("turismo_postulaciones")
            .insert(
                {
                    "organizacion_id": org_id,
                    "solicitud_id": str(solicitud_id),
                    "chofer_id": chofer["id"],
                    "mensaje": body.mensaje,
                    "estado": "pendiente",
                }
            )
            .execute()
        )
        return res.data[0]
    except Exception as e:
        if "duplicate" in str(e).lower() or "uq_turismo_postulacion" in str(e).lower():
            raise HTTPException(status_code=409, detail="Ya te postulaste a este viaje turístico.")
        raise HTTPException(status_code=500, detail=f"Error al postularse: {e}")


@router.get("/chofer/mis-viajes")
def get_chofer_mis_viajes(claims: Dict[str, Any] = Depends(get_current_chofer)):
    """Lista los viajes turísticos asignados al chofer."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")
    cfg = _get_or_default_config(org_id)

    chofer = _get_chofer_row(user_id, org_id)
    if not chofer:
        return []

    res = (
        supabase.table("turismo_solicitudes")
        .select(
            "*, paquete:turismo_paquetes(id, titulo, categoria, duracion_estimada, itinerario), "
            "cliente:usuarios!turismo_solicitudes_cliente_id_fkey(nombre, telefono)"
        )
        .eq("organizacion_id", org_id)
        .eq("chofer_id", chofer["id"])
        .order("fecha_salida", desc=False)
        .order("hora_salida", desc=False)
        .execute()
    )
    viajes = res.data or []
    comision = float(cfg.get("comision_chofer_pct") or 15.0)
    for v in viajes:
        precio = v.get("precio_final") or v.get("precio_estimado")
        v["ganancia_estimada_chofer"] = (
            round(float(precio) * (1.0 - comision / 100.0), 2) if precio else None
        )
    return viajes


@router.post("/chofer/solicitudes/{solicitud_id}/estado")
def update_chofer_solicitud_estado(
    solicitud_id: UUID,
    body: TurismoChoferEstadoUpdate,
    claims: Dict[str, Any] = Depends(get_current_chofer),
):
    """Permite al chofer asignado avanzar un viaje turístico: asignada -> en_curso -> finalizada."""
    org_id = claims.get("organizacion_id")
    user_id = claims.get("sub")
    chofer = _get_chofer_row(user_id, org_id)
    if not chofer:
        raise HTTPException(status_code=404, detail="Perfil de chofer no encontrado.")

    check = (
        supabase.table("turismo_solicitudes")
        .select("id, estado")
        .eq("id", str(solicitud_id))
        .eq("organizacion_id", org_id)
        .eq("chofer_id", chofer["id"])
        .limit(1)
        .execute()
    )
    if not check.data:
        raise HTTPException(status_code=404, detail="Viaje turístico asignado no encontrado.")

    actual = check.data[0]["estado"]
    if body.estado == "en_curso" and actual != "asignada":
        raise HTTPException(status_code=400, detail="Solo se puede iniciar un viaje en estado 'asignada'.")
    if body.estado == "finalizada" and actual != "en_curso":
        raise HTTPException(status_code=400, detail="Solo se puede finalizar un viaje en estado 'en_curso'.")

    res = (
        supabase.table("turismo_solicitudes")
        .update({"estado": body.estado, "updated_at": datetime.now(timezone.utc).isoformat()})
        .eq("id", str(solicitud_id))
        .execute()
    )
    return res.data[0]


# ============================================================================
# 5. GESTIÓN ADMINISTRACIÓN
# ============================================================================


@router.get("/admin/solicitudes")
def admin_list_solicitudes(
    estado: Optional[str] = Query(default=None),
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """Lista todas las solicitudes turísticas de la organización con postulaciones y cliente/chofer."""
    org_id = claims.get("organizacion_id")
    query = (
        supabase.table("turismo_solicitudes")
        .select(
            "*, paquete:turismo_paquetes(id, titulo, categoria), "
            "cliente:usuarios!turismo_solicitudes_cliente_id_fkey(nombre, email, telefono), "
            "chofer:choferes(id, vehiculo, patente, usuarios(nombre, telefono)), "
            "postulaciones:turismo_postulaciones(id, chofer_id, mensaje, estado, created_at, "
            "chofer:choferes(id, vehiculo, patente, usuarios(nombre, telefono)))"
        )
        .eq("organizacion_id", org_id)
    )
    if estado and estado != "todos":
        query = query.eq("estado", estado)

    res = query.order("created_at", desc=True).limit(150).execute()
    return res.data or []


@router.put("/admin/solicitudes/{solicitud_id}")
def admin_update_solicitud(
    solicitud_id: UUID,
    data: TurismoSolicitudAdminUpdate,
    background_tasks: BackgroundTasks,
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """Cotiza, confirma, asigna chofer o actualiza estado de una solicitud turística."""
    org_id = claims.get("organizacion_id")
    admin_id = claims.get("sub")

    existing_res = (
        supabase.table("turismo_solicitudes")
        .select(
            "*, cliente:usuarios!turismo_solicitudes_cliente_id_fkey(nombre, telefono)"
        )
        .eq("id", str(solicitud_id))
        .eq("organizacion_id", org_id)
        .limit(1)
        .execute()
    )
    if not existing_res.data:
        raise HTTPException(status_code=404, detail="Solicitud turística no encontrada.")
    existing = existing_res.data[0]

    updates: Dict[str, Any] = {
        "gestionado_por": admin_id,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    if data.precio_final is not None:
        updates["precio_final"] = data.precio_final
    if data.observaciones is not None:
        updates["observaciones"] = data.observaciones
    if data.motivo_cancelacion is not None:
        updates["motivo_cancelacion"] = data.motivo_cancelacion

    assigned_chofer_phone: Optional[str] = None
    assigned_chofer_name: Optional[str] = None

    if data.chofer_id is not None:
        ch_res = (
            supabase.table("choferes")
            .select("id, vehiculo, patente, usuarios(nombre, telefono)")
            .eq("id", str(data.chofer_id))
            .eq("organizacion_id", org_id)
            .limit(1)
            .execute()
        )
        if not ch_res.data:
            raise HTTPException(status_code=404, detail="Chofer no encontrado en la organización.")
        updates["chofer_id"] = str(data.chofer_id)
        if not data.estado:
            updates["estado"] = "asignada"
        ch_user = ch_res.data[0].get("usuarios") or {}
        assigned_chofer_phone = ch_user.get("telefono")
        assigned_chofer_name = ch_user.get("nombre")

    if data.estado is not None:
        updates["estado"] = data.estado

    res = (
        supabase.table("turismo_solicitudes")
        .update(updates)
        .eq("id", str(solicitud_id))
        .eq("organizacion_id", org_id)
        .execute()
    )
    updated = res.data[0]

    # Actualizar postulaciones si se asignó un chofer
    if data.chofer_id is not None:
        try:
            supabase.table("turismo_postulaciones").update({"estado": "aprobada"}).eq(
                "solicitud_id", str(solicitud_id)
            ).eq("chofer_id", str(data.chofer_id)).execute()
            supabase.table("turismo_postulaciones").update({"estado": "rechazada"}).eq(
                "solicitud_id", str(solicitud_id)
            ).neq("chofer_id", str(data.chofer_id)).execute()
        except Exception as e:
            logger.warning(f"[TURISMO] No se pudieron actualizar postulaciones: {e}")

    # Notificaciones WhatsApp opcionales
    if data.notificar_whatsapp:
        cliente_info = existing.get("cliente") or {}
        cliente_phone = cliente_info.get("telefono")
        nuevo_estado = updates.get("estado")

        if cliente_phone and nuevo_estado in ("cotizada", "confirmada", "asignada", "cancelada"):
            precio_txt = (
                f"\nImporte confirmado: ${int(updated['precio_final']):,}".replace(",", ".")
                if updated.get("precio_final")
                else ""
            )
            chofer_txt = f"\nChofer asignado: {assigned_chofer_name}" if assigned_chofer_name else ""
            msg_cliente = (
                f"🧭 *Actualización Turismo UBI*\n"
                f"Servicio: {existing['titulo_servicio']}\n"
                f"Estado: *{nuevo_estado.upper()}*{precio_txt}{chofer_txt}"
            )
            _notify_whatsapp_bg(background_tasks, cliente_phone, msg_cliente)

        if assigned_chofer_phone:
            msg_chofer = (
                f"🧭 *Viaje Turístico Asignado — UBI*\n"
                f"Servicio: {existing['titulo_servicio']}\n"
                f"Fecha: {existing['fecha_salida']} {str(existing['hora_salida'])[:5]} hs\n"
                f"Retiro: {existing['punto_retiro']}\n"
                f"Destino: {existing['destino_texto']}\n"
                f"Pasajeros: {existing['cantidad_pasajeros']}"
            )
            _notify_whatsapp_bg(background_tasks, assigned_chofer_phone, msg_chofer)

    return updated


@router.get("/admin/choferes")
def admin_list_choferes_turismo(claims: Dict[str, Any] = Depends(get_current_admin)):
    """Lista todos los choferes de la organización junto con su configuración de Turismo."""
    org_id = claims.get("organizacion_id")

    ch_res = (
        supabase.table("choferes")
        .select("id, vehiculo, patente, usuarios(nombre, email, telefono, activo)")
        .eq("organizacion_id", org_id)
        .order("creado_en", desc=True)
        .execute()
    )
    choferes = ch_res.data or []

    tc_res = (
        supabase.table("turismo_choferes")
        .select("*")
        .eq("organizacion_id", org_id)
        .execute()
    )
    tc_map = {row["chofer_id"]: row for row in (tc_res.data or [])}

    result = []
    for ch in choferes:
        tc = tc_map.get(ch["id"])
        result.append(
            {
                "chofer_id": ch["id"],
                "vehiculo": ch.get("vehiculo"),
                "patente": ch.get("patente"),
                "usuario": ch.get("usuarios"),
                "habilitado": bool(tc and tc.get("habilitado")),
                "solicitud_pendiente": bool(tc and tc.get("solicitud_pendiente")),
                "tipo_vehiculo": tc.get("tipo_vehiculo") if tc else ch.get("vehiculo"),
                "capacidad_pasajeros": tc.get("capacidad_pasajeros", 4) if tc else 4,
                "acepta_equipo_pesca": bool(tc and tc.get("acepta_equipo_pesca")),
                "idiomas": tc.get("idiomas") if tc else None,
                "notas_admin": tc.get("notas_admin") if tc else None,
            }
        )

    return result


@router.put("/admin/choferes/{chofer_id}")
def admin_upsert_chofer_turismo(
    chofer_id: UUID,
    data: TurismoChoferAdminUpdate,
    claims: Dict[str, Any] = Depends(get_current_admin),
):
    """Habilita o actualiza el perfil turístico de un chofer."""
    org_id = claims.get("organizacion_id")

    ch_check = (
        supabase.table("choferes")
        .select("id")
        .eq("id", str(chofer_id))
        .eq("organizacion_id", org_id)
        .limit(1)
        .execute()
    )
    if not ch_check.data:
        raise HTTPException(status_code=404, detail="Chofer no encontrado en la organización.")

    payload = {
        "organizacion_id": org_id,
        "chofer_id": str(chofer_id),
        "habilitado": data.habilitado,
        "solicitud_pendiente": False,
        "tipo_vehiculo": data.tipo_vehiculo,
        "capacidad_pasajeros": data.capacidad_pasajeros,
        "acepta_equipo_pesca": data.acepta_equipo_pesca,
        "idiomas": data.idiomas,
        "notas_admin": data.notas_admin,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    res = (
        supabase.table("turismo_choferes")
        .upsert(payload, on_conflict="chofer_id")
        .execute()
    )
    return res.data[0]
