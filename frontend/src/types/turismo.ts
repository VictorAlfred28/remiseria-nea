export type ModoAsignacionTurismo = 'manual_admin' | 'postulacion_choferes' | 'ambos';
export type TipoPrecioTurismo = 'fijo' | 'por_persona' | 'a_cotizar';
export type EstadoSolicitudTurismo =
  | 'pendiente'
  | 'cotizada'
  | 'confirmada'
  | 'asignada'
  | 'en_curso'
  | 'finalizada'
  | 'cancelada';

export interface TurismoConfig {
  id?: string | null;
  organizacion_id?: string | null;
  activo: boolean;
  visible_pasajeros: boolean;
  visible_choferes: boolean;
  modo_asignacion: ModoAsignacionTurismo;
  descuento_socio_pct: number;
  comision_chofer_pct: number;
  sena_porcentaje: number;
  anticipacion_min_horas: number;
  whatsapp_contacto?: string | null;
  mensaje_bienvenida?: string | null;
  politica_cancelacion?: string | null;
  categorias_activas: string[];
}

export interface TurismoPaquete {
  id: string;
  organizacion_id: string;
  titulo: string;
  categoria: string;
  subtitulo?: string | null;
  descripcion?: string | null;
  itinerario?: string | null;
  origen_sugerido?: string | null;
  destino_nombre: string;
  destino_lat?: number | null;
  destino_lng?: number | null;
  duracion_estimada?: string | null;
  capacidad_max: number;
  tipo_precio: TipoPrecioTurismo;
  precio_base: number;
  incluye_espera: boolean;
  incluye_ida_vuelta: boolean;
  incluye_peajes: boolean;
  imagen_url?: string | null;
  galeria_urls?: string[];
  destacado: boolean;
  activo: boolean;
  orden: number;
  created_at?: string;
  updated_at?: string;
}

export interface TurismoPaqueteInput {
  titulo: string;
  categoria: string;
  subtitulo?: string;
  descripcion?: string;
  itinerario?: string;
  origen_sugerido?: string;
  destino_nombre: string;
  destino_lat?: number | null;
  destino_lng?: number | null;
  duracion_estimada?: string;
  capacidad_max: number;
  tipo_precio: TipoPrecioTurismo;
  precio_base: number;
  incluye_espera: boolean;
  incluye_ida_vuelta: boolean;
  incluye_peajes: boolean;
  imagen_url?: string | null;
  galeria_urls?: string[];
  destacado: boolean;
  activo: boolean;
  orden: number;
}

export interface TurismoPostulacion {
  id: string;
  solicitud_id: string;
  chofer_id: string;
  mensaje?: string | null;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  created_at: string;
  chofer?: {
    id: string;
    vehiculo?: string;
    patente?: string;
    usuarios?: {
      nombre?: string;
      telefono?: string;
    };
  };
}

export interface TurismoSolicitud {
  id: string;
  organizacion_id: string;
  paquete_id?: string | null;
  cliente_id: string;
  chofer_id?: string | null;
  es_personalizado: boolean;
  titulo_servicio: string;
  fecha_salida: string;
  hora_salida: string;
  punto_retiro: string;
  punto_retiro_lat?: number | null;
  punto_retiro_lng?: number | null;
  destino_texto: string;
  cantidad_pasajeros: number;
  requiere_equipaje_extra: boolean;
  observaciones?: string | null;
  es_socio_vip: boolean;
  descuento_aplicado_pct: number;
  precio_estimado?: number | null;
  precio_final?: number | null;
  estado: EstadoSolicitudTurismo;
  motivo_cancelacion?: string | null;
  created_at: string;
  paquete?: {
    id: string;
    titulo: string;
    categoria: string;
    imagen_url?: string | null;
    duracion_estimada?: string | null;
    itinerario?: string | null;
  } | null;
  cliente?: {
    nombre?: string;
    email?: string;
    telefono?: string;
  } | null;
  chofer?: {
    id: string;
    vehiculo?: string;
    patente?: string;
    usuarios?: {
      nombre?: string;
      telefono?: string;
      foto_perfil?: string;
    };
  } | null;
  postulaciones?: TurismoPostulacion[];
  mi_postulacion_estado?: 'pendiente' | 'aprobada' | 'rechazada' | null;
  ganancia_estimada_chofer?: number | null;
}

export interface TurismoChoferPerfil {
  chofer_id: string;
  vehiculo?: string | null;
  patente?: string | null;
  usuario?: {
    nombre?: string;
    email?: string;
    telefono?: string;
    activo?: boolean;
  } | null;
  habilitado: boolean;
  solicitud_pendiente: boolean;
  tipo_vehiculo?: string | null;
  capacidad_pasajeros: number;
  acepta_equipo_pesca: boolean;
  idiomas?: string | null;
  notas_admin?: string | null;
}

export interface TurismoChoferEstadoResponse {
  chofer_id?: string;
  habilitado: boolean;
  solicitud_pendiente: boolean;
  perfil: any | null;
  config: TurismoConfig;
  oportunidades_count: number;
  asignados_count: number;
}
