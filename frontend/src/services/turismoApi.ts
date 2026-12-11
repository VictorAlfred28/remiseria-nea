import { api } from './api';
import { optimizeUpload } from '../utils/uploadOptimizer';
import type {
  TurismoConfig,
  TurismoPaquete,
  TurismoPaqueteInput,
  TurismoSolicitud,
  TurismoChoferPerfil,
  TurismoChoferEstadoResponse,
} from '../types/turismo';

// ── Configuración ─────────────────────────────────────────────────────────────

export const getTurismoConfig = async (): Promise<TurismoConfig> => {
  const res = await api.get('/turismo/config');
  return res.data;
};

export const saveTurismoConfig = async (data: TurismoConfig): Promise<TurismoConfig> => {
  const res = await api.put('/turismo/config', data);
  return res.data;
};

// ── Paquetes / Destinos ───────────────────────────────────────────────────────

export const getTurismoPaquetes = async (opts?: {
  includeInactive?: boolean;
  categoria?: string;
}): Promise<TurismoPaquete[]> => {
  const params: Record<string, any> = {};
  if (opts?.includeInactive) params.include_inactive = true;
  if (opts?.categoria && opts.categoria !== 'Todos') params.categoria = opts.categoria;
  const res = await api.get('/turismo/paquetes', { params });
  return res.data;
};

export const createTurismoPaquete = async (data: TurismoPaqueteInput): Promise<TurismoPaquete> => {
  const res = await api.post('/turismo/paquetes', data);
  return res.data;
};

export const updateTurismoPaquete = async (
  paqueteId: string,
  data: TurismoPaqueteInput
): Promise<TurismoPaquete> => {
  const res = await api.put(`/turismo/paquetes/${paqueteId}`, data);
  return res.data;
};

export const deleteTurismoPaquete = async (paqueteId: string): Promise<void> => {
  await api.delete(`/turismo/paquetes/${paqueteId}`);
};

export const uploadTurismoImage = async (file: File): Promise<string> => {
  let fileToUpload: File = file;
  try {
    const { file: optimized } = await optimizeUpload(file, 'banner');
    fileToUpload = optimized;
  } catch {
    // Si el navegador no soporta compresión cliente (ej. formato especial), el backend optimiza con Pillow
    fileToUpload = file;
  }

  const formData = new FormData();
  formData.append('imagen', fileToUpload);

  const res = await api.post('/turismo/upload-imagen', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  if (!res.data?.imagen_url) {
    throw new Error('El servidor no devolvió la URL de la imagen.');
  }
  return res.data.imagen_url;
};

// ── Pasajeros / Socios ────────────────────────────────────────────────────────

export const createTurismoSolicitud = async (payload: {
  paquete_id?: string | null;
  es_personalizado?: boolean;
  titulo_servicio?: string;
  fecha_salida: string;
  hora_salida: string;
  punto_retiro: string;
  punto_retiro_lat?: number | null;
  punto_retiro_lng?: number | null;
  destino_texto?: string;
  cantidad_pasajeros: number;
  requiere_equipaje_extra: boolean;
  observaciones?: string;
}): Promise<TurismoSolicitud> => {
  const res = await api.post('/turismo/solicitudes', payload);
  return res.data;
};

export const getMisSolicitudesTurismo = async (): Promise<TurismoSolicitud[]> => {
  const res = await api.get('/turismo/mis-solicitudes');
  return res.data;
};

export const cancelarSolicitudTurismo = async (
  solicitudId: string,
  motivo?: string
): Promise<TurismoSolicitud> => {
  const res = await api.post(`/turismo/solicitudes/${solicitudId}/cancelar`, {
    motivo_cancelacion: motivo,
  });
  return res.data;
};

// ── Choferes ──────────────────────────────────────────────────────────────────

export const getChoferTurismoEstado = async (): Promise<TurismoChoferEstadoResponse> => {
  const res = await api.get('/turismo/chofer/estado');
  return res.data;
};

export const solicitarHabilitacionTurismo = async (payload: {
  tipo_vehiculo?: string;
  capacidad_pasajeros: number;
  acepta_equipo_pesca: boolean;
  idiomas?: string;
}) => {
  const res = await api.post('/turismo/chofer/solicitar-habilitacion', payload);
  return res.data;
};

export const getChoferTurismoOportunidades = async (): Promise<TurismoSolicitud[]> => {
  const res = await api.get('/turismo/chofer/oportunidades');
  return res.data;
};

export const postularTurismo = async (solicitudId: string, mensaje?: string) => {
  const res = await api.post(`/turismo/chofer/solicitudes/${solicitudId}/postular`, {
    mensaje,
  });
  return res.data;
};

export const getChoferTurismoMisViajes = async (): Promise<TurismoSolicitud[]> => {
  const res = await api.get('/turismo/chofer/mis-viajes');
  return res.data;
};

export const updateChoferTurismoViajeEstado = async (
  solicitudId: string,
  estado: 'en_curso' | 'finalizada'
): Promise<TurismoSolicitud> => {
  const res = await api.post(`/turismo/chofer/solicitudes/${solicitudId}/estado`, {
    estado,
  });
  return res.data;
};

// ── Administración ────────────────────────────────────────────────────────────

export const getAdminTurismoSolicitudes = async (
  estado?: string
): Promise<TurismoSolicitud[]> => {
  const params = estado && estado !== 'todos' ? { estado } : {};
  const res = await api.get('/turismo/admin/solicitudes', { params });
  return res.data;
};

export const updateAdminTurismoSolicitud = async (
  solicitudId: string,
  payload: {
    estado?: string;
    precio_final?: number | null;
    chofer_id?: string | null;
    motivo_cancelacion?: string;
    observaciones?: string;
    notificar_whatsapp?: boolean;
  }
): Promise<TurismoSolicitud> => {
  const res = await api.put(`/turismo/admin/solicitudes/${solicitudId}`, payload);
  return res.data;
};

export const getAdminTurismoChoferes = async (): Promise<TurismoChoferPerfil[]> => {
  const res = await api.get('/turismo/admin/choferes');
  return res.data;
};

export const updateAdminTurismoChofer = async (
  choferId: string,
  payload: {
    habilitado: boolean;
    tipo_vehiculo?: string;
    capacidad_pasajeros: number;
    acepta_equipo_pesca: boolean;
    idiomas?: string;
    notas_admin?: string;
  }
) => {
  const res = await api.put(`/turismo/admin/choferes/${choferId}`, payload);
  return res.data;
};
