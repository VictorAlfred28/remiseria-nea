import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  Compass,
  Settings,
  Map as MapIcon,
  ClipboardList,
  Car,
  PlusCircle,
  Loader2,
  Save,
  Trash2,
  Edit3,
  Upload,
  CheckCircle2,
  XCircle,
  MessageCircle,
  Users,
  Calendar,
  Star,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  getTurismoConfig,
  saveTurismoConfig,
  getTurismoPaquetes,
  createTurismoPaquete,
  updateTurismoPaquete,
  deleteTurismoPaquete,
  uploadTurismoImage,
  getAdminTurismoSolicitudes,
  updateAdminTurismoSolicitud,
  getAdminTurismoChoferes,
  updateAdminTurismoChofer,
} from '../../services/turismoApi';
import type {
  TurismoConfig,
  TurismoPaquete,
  TurismoPaqueteInput,
  TurismoSolicitud,
  TurismoChoferPerfil,
} from '../../types/turismo';
import { formatPrecioARS } from './TurismoPaqueteCard';

type AdminTurismoSubTab = 'config' | 'paquetes' | 'solicitudes' | 'choferes';

const DEFAULT_CATEGORIAS = [
  'Pesca Deportiva',
  'Esteros y Naturaleza',
  'City Tour',
  'Playas y Costanera',
  'Interior Provincial',
  'Hotel / Aeropuerto',
];

const EMPTY_PAQUETE: TurismoPaqueteInput = {
  titulo: '',
  categoria: 'Pesca Deportiva',
  subtitulo: '',
  descripcion: '',
  itinerario: '',
  origen_sugerido: '',
  destino_nombre: '',
  duracion_estimada: '',
  capacidad_max: 4,
  tipo_precio: 'fijo',
  precio_base: 0,
  incluye_espera: false,
  incluye_ida_vuelta: true,
  incluye_peajes: false,
  imagen_url: '',
  galeria_urls: [],
  destacado: false,
  activo: true,
  orden: 0,
};

const ESTADO_BADGE: Record<string, string> = {
  pendiente: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  cotizada: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  confirmada: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  asignada: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  en_curso: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
  finalizada: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  cancelada: 'bg-red-500/20 text-red-300 border-red-500/30',
};

export default function TurismoAdminTab() {
  const [subTab, setSubTab] = useState<AdminTurismoSubTab>('config');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Config
  const [config, setConfig] = useState<TurismoConfig>({
    activo: false,
    visible_pasajeros: true,
    visible_choferes: true,
    modo_asignacion: 'ambos',
    descuento_socio_pct: 10,
    comision_chofer_pct: 15,
    sena_porcentaje: 30,
    anticipacion_min_horas: 4,
    whatsapp_contacto: '',
    mensaje_bienvenida: 'Traslados privados y experiencias turísticas con choferes habilitados.',
    politica_cancelacion: 'Cancelación sin cargo hasta 12 horas antes de la salida.',
    categorias_activas: DEFAULT_CATEGORIAS,
  });
  const [nuevaCategoria, setNuevaCategoria] = useState('');

  // Paquetes
  const [paquetes, setPaquetes] = useState<TurismoPaquete[]>([]);
  const [showPaqueteModal, setShowPaqueteModal] = useState(false);
  const [editingPaqueteId, setEditingPaqueteId] = useState<string | null>(null);
  const [paqueteForm, setPaqueteForm] = useState<TurismoPaqueteInput>(EMPTY_PAQUETE);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Solicitudes
  const [solicitudes, setSolicitudes] = useState<TurismoSolicitud[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [editSolId, setEditSolId] = useState<string | null>(null);
  const [solPrecioDraft, setSolPrecioDraft] = useState<string>('');
  const [solChoferDraft, setSolChoferDraft] = useState<string>('');
  const [solEstadoDraft, setSolEstadoDraft] = useState<string>('confirmada');

  // Choferes
  const [choferes, setChoferes] = useState<TurismoChoferPerfil[]>([]);
  const [editingChofer, setEditingChofer] = useState<TurismoChoferPerfil | null>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cfg, paqs, sols, chofs] = await Promise.all([
        getTurismoConfig(),
        getTurismoPaquetes({ includeInactive: true }).catch(() => []),
        getAdminTurismoSolicitudes().catch(() => []),
        getAdminTurismoChoferes().catch(() => []),
      ]);
      setConfig({
        ...cfg,
        categorias_activas:
          Array.isArray(cfg.categorias_activas) && cfg.categorias_activas.length > 0
            ? cfg.categorias_activas
            : DEFAULT_CATEGORIAS,
      });
      setPaquetes(paqs || []);
      setSolicitudes(sols || []);
      setChoferes(chofs || []);
    } catch (e: any) {
      notify('err', e?.response?.data?.detail || 'No se pudieron cargar los datos de Turismo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // ── Guardar Config ──────────────────────────────────────────────────────────
  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveTurismoConfig(config);
      setConfig(saved);
      notify('ok', 'Configuración de Turismo guardada correctamente.');
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'Error al guardar configuración.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategoria = () => {
    const clean = nuevaCategoria.trim();
    if (!clean) return;
    if (config.categorias_activas.includes(clean)) return;
    setConfig((prev) => ({
      ...prev,
      categorias_activas: [...prev.categorias_activas, clean],
    }));
    setNuevaCategoria('');
  };

  const handleRemoveCategoria = (cat: string) => {
    setConfig((prev) => ({
      ...prev,
      categorias_activas: prev.categorias_activas.filter((c) => c !== cat),
    }));
  };

  // ── CRUD Paquetes ───────────────────────────────────────────────────────────
  const openNewPaquete = () => {
    setEditingPaqueteId(null);
    setUploadStatus(null);
    setPaqueteForm({
      ...EMPTY_PAQUETE,
      categoria: config.categorias_activas[0] || 'Pesca Deportiva',
      orden: paquetes.length,
    });
    setShowPaqueteModal(true);
  };

  const openEditPaquete = (p: TurismoPaquete) => {
    setEditingPaqueteId(p.id);
    setUploadStatus(null);
    setPaqueteForm({
      titulo: p.titulo,
      categoria: p.categoria,
      subtitulo: p.subtitulo || '',
      descripcion: p.descripcion || '',
      itinerario: p.itinerario || '',
      origen_sugerido: p.origen_sugerido || '',
      destino_nombre: p.destino_nombre,
      destino_lat: p.destino_lat,
      destino_lng: p.destino_lng,
      duracion_estimada: p.duracion_estimada || '',
      capacidad_max: p.capacidad_max,
      tipo_precio: p.tipo_precio,
      precio_base: Number(p.precio_base || 0),
      incluye_espera: p.incluye_espera,
      incluye_ida_vuelta: p.incluye_ida_vuelta,
      incluye_peajes: p.incluye_peajes,
      imagen_url: p.imagen_url || '',
      galeria_urls: p.galeria_urls || [],
      destacado: p.destacado,
      activo: p.activo,
      orden: p.orden,
    });
    setShowPaqueteModal(true);
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImg(true);
    setUploadStatus(null);
    try {
      const publicUrl = await uploadTurismoImage(file);
      setPaqueteForm((prev) => ({ ...prev, imagen_url: publicUrl }));
      setUploadStatus({ type: 'ok', text: 'Imagen subida correctamente. Tocá Guardar Cambios.' });
    } catch (err: any) {
      const detail = err?.response?.data?.detail || err?.message || 'Error al subir la imagen.';
      setUploadStatus({ type: 'err', text: detail });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSavePaquete = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingPaqueteId) {
        await updateTurismoPaquete(editingPaqueteId, paqueteForm);
        notify('ok', 'Paquete turístico actualizado.');
      } else {
        await createTurismoPaquete(paqueteForm);
        notify('ok', 'Paquete turístico creado.');
      }
      setShowPaqueteModal(false);
      const updated = await getTurismoPaquetes({ includeInactive: true });
      setPaquetes(updated);
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'Error guardando el paquete.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePaqueteActivo = async (p: TurismoPaquete) => {
    try {
      await updateTurismoPaquete(p.id, {
        titulo: p.titulo,
        categoria: p.categoria,
        subtitulo: p.subtitulo || '',
        descripcion: p.descripcion || '',
        itinerario: p.itinerario || '',
        origen_sugerido: p.origen_sugerido || '',
        destino_nombre: p.destino_nombre,
        destino_lat: p.destino_lat,
        destino_lng: p.destino_lng,
        duracion_estimada: p.duracion_estimada || '',
        capacidad_max: p.capacidad_max,
        tipo_precio: p.tipo_precio,
        precio_base: Number(p.precio_base || 0),
        incluye_espera: p.incluye_espera,
        incluye_ida_vuelta: p.incluye_ida_vuelta,
        incluye_peajes: p.incluye_peajes,
        imagen_url: p.imagen_url || '',
        galeria_urls: p.galeria_urls || [],
        destacado: p.destacado,
        activo: !p.activo,
        orden: p.orden,
      });
      setPaquetes((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo: !p.activo } : x)));
    } catch {
      notify('err', 'No se pudo cambiar el estado del paquete.');
    }
  };

  const handleDeletePaquete = async (id: string) => {
    if (!window.confirm('¿Eliminar este paquete turístico definitivamente?')) return;
    try {
      await deleteTurismoPaquete(id);
      setPaquetes((prev) => prev.filter((p) => p.id !== id));
      notify('ok', 'Paquete eliminado.');
    } catch {
      notify('err', 'Error al eliminar el paquete.');
    }
  };

  // ── Gestión Solicitudes ─────────────────────────────────────────────────────
  const openManageSolicitud = (s: TurismoSolicitud) => {
    setEditSolId(s.id);
    setSolPrecioDraft(
      s.precio_final != null
        ? String(s.precio_final)
        : s.precio_estimado != null
          ? String(s.precio_estimado)
          : ''
    );
    setSolChoferDraft(s.chofer_id || '');
    setSolEstadoDraft(s.estado);
  };

  const handleUpdateSolicitud = async (solicitudId: string) => {
    setSaving(true);
    try {
      await updateAdminTurismoSolicitud(solicitudId, {
        estado: solChoferDraft && solEstadoDraft === 'pendiente' ? 'asignada' : solEstadoDraft,
        precio_final: solPrecioDraft !== '' ? Number(solPrecioDraft) : null,
        chofer_id: solChoferDraft || null,
        notificar_whatsapp: true,
      });
      setEditSolId(null);
      const refreshed = await getAdminTurismoSolicitudes();
      setSolicitudes(refreshed);
      notify('ok', 'Solicitud turística actualizada.');
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'Error al actualizar solicitud.');
    } finally {
      setSaving(false);
    }
  };

  const handleAprobarPostulacion = async (solicitudId: string, choferId: string) => {
    if (!window.confirm('¿Asignar este chofer postulado al viaje turístico?')) return;
    setSaving(true);
    try {
      await updateAdminTurismoSolicitud(solicitudId, {
        chofer_id: choferId,
        estado: 'asignada',
        notificar_whatsapp: true,
      });
      const refreshed = await getAdminTurismoSolicitudes();
      setSolicitudes(refreshed);
      notify('ok', 'Chofer asignado y notificado.');
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'Error asignando chofer.');
    } finally {
      setSaving(false);
    }
  };

  // ── Gestión Choferes Habilitados ────────────────────────────────────────────
  const handleQuickToggleChofer = async (ch: TurismoChoferPerfil) => {
    try {
      await updateAdminTurismoChofer(ch.chofer_id, {
        habilitado: !ch.habilitado,
        tipo_vehiculo: ch.tipo_vehiculo || ch.vehiculo || '',
        capacidad_pasajeros: ch.capacidad_pasajeros || 4,
        acepta_equipo_pesca: ch.acepta_equipo_pesca,
        idiomas: ch.idiomas || '',
        notas_admin: ch.notas_admin || '',
      });
      setChoferes((prev) =>
        prev.map((item) =>
          item.chofer_id === ch.chofer_id
            ? { ...item, habilitado: !ch.habilitado, solicitud_pendiente: false }
            : item
        )
      );
      notify('ok', `Chofer ${!ch.habilitado ? 'habilitado' : 'deshabilitado'} para Turismo.`);
    } catch {
      notify('err', 'Error actualizando chofer.');
    }
  };

  const handleSaveChoferModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingChofer) return;
    setSaving(true);
    try {
      await updateAdminTurismoChofer(editingChofer.chofer_id, {
        habilitado: editingChofer.habilitado,
        tipo_vehiculo: editingChofer.tipo_vehiculo || '',
        capacidad_pasajeros: editingChofer.capacidad_pasajeros || 4,
        acepta_equipo_pesca: editingChofer.acepta_equipo_pesca,
        idiomas: editingChofer.idiomas || '',
        notas_admin: editingChofer.notas_admin || '',
      });
      setEditingChofer(null);
      const refreshed = await getAdminTurismoChoferes();
      setChoferes(refreshed);
      notify('ok', 'Perfil turístico del chofer actualizado.');
    } catch {
      notify('err', 'No se pudo actualizar el perfil turístico.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="animate-spin text-teal-400 mb-4" size={32} />
        <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">
          Cargando Módulo Turismo...
        </p>
      </div>
    );
  }

  const choferesHabilitados = choferes.filter((c) => c.habilitado);
  const pendientesCount = solicitudes.filter((s) => s.estado === 'pendiente').length;
  const solicitudesFiltradas =
    filtroEstado === 'todos'
      ? solicitudes
      : solicitudes.filter((s) => s.estado === filtroEstado);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300 w-full">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/20 text-teal-400 border border-teal-400/30">
              <Compass size={22} />
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight">Módulo Turismo</h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border ${
                config.activo
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-zinc-800 text-zinc-400 border-zinc-700'
              }`}
            >
              {config.activo ? 'Activo' : 'Pausado'}
            </span>
          </div>
          <p className="text-zinc-400 text-xs sm:text-sm mt-1">
            Configurá visibilidad por panel, paquetes turísticos, reservas y choferes habilitados.
          </p>
        </div>

        <button
          onClick={loadAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-300 w-fit"
        >
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/15 border-red-500/30 text-red-300'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="overflow-x-auto pb-1">
        <div className="flex bg-zinc-900/60 p-1 rounded-xl border border-zinc-800 w-max min-w-full sm:w-fit gap-1">
          {[
            { id: 'config', label: 'Configuración', icon: Settings },
            { id: 'paquetes', label: `Paquetes (${paquetes.length})`, icon: MapIcon },
            {
              id: 'solicitudes',
              label: `Solicitudes (${solicitudes.length})`,
              icon: ClipboardList,
              badge: pendientesCount,
            },
            {
              id: 'choferes',
              label: `Choferes (${choferesHabilitados.length})`,
              icon: Car,
              badge: choferes.filter((c) => c.solicitud_pendiente).length,
            },
          ].map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              onClick={() => setSubTab(id as AdminTurismoSubTab)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                subTab === id
                  ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon size={15} />
              <span>{label}</span>
              {badge != null && badge > 0 && (
                <span className="bg-[#00D4FF] text-[#030712] px-1.5 py-0.5 rounded-full text-[10px] font-black">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── SUBTAB 1: CONFIGURACIÓN ── */}
      {subTab === 'config' && (
        <form onSubmit={handleSaveConfig} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-teal-400">
              Activación y Visibilidad por Panel
            </h3>

            {[
              {
                key: 'activo' as const,
                title: 'Activar Módulo Turismo',
                desc: 'Switch maestro. Si está apagado, la pestaña se oculta en Pasajeros y Choferes.',
                checked: config.activo,
              },
              {
                key: 'visible_pasajeros' as const,
                title: 'Visible en Panel Socios / Pasajeros',
                desc: 'Habilita catálogo, reservas y viajes turísticos a medida.',
                checked: config.visible_pasajeros,
              },
              {
                key: 'visible_choferes' as const,
                title: 'Visible en Panel Choferes',
                desc: 'Muestra la tarjeta Turismo en /chofer para oportunidades y agenda turística.',
                checked: config.visible_choferes,
              },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={item.checked}
                onClick={() => setConfig({ ...config, [item.key]: !item.checked })}
                className={`w-full text-left flex items-center justify-between gap-4 p-4 rounded-xl border transition-all ${
                  item.checked
                    ? 'bg-blue-500/10 border-blue-500/30'
                    : 'bg-black/30 border-white/5 hover:border-white/15'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-bold text-white block">{item.title}</span>
                  <span className="text-xs text-zinc-400 block mt-0.5 leading-relaxed">
                    {item.desc}
                  </span>
                </div>
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    item.checked ? 'bg-[#0D6EFD]' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-md transform transition-transform ${
                      item.checked ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            ))}

            {/* Categorías activas */}
            <div className="pt-2 space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block">
                Categorías Turísticas Activas
              </label>
              <div className="flex flex-wrap gap-2">
                {config.categorias_activas.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-bold"
                  >
                    {cat}
                    <button
                      type="button"
                      onClick={() => handleRemoveCategoria(cat)}
                      className="text-teal-200 hover:text-red-400 ml-0.5"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 mt-2">
                <input
                  type="text"
                  value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  placeholder="Agregar categoría (ej: Bodegas / Eventos)"
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-teal-500"
                />
                <button
                  type="button"
                  onClick={handleAddCategoria}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
                >
                  Agregar
                </button>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-teal-400">
              Reglas Comerciales y Operativas
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Descuento Socio (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={config.descuento_socio_pct}
                  onChange={(e) =>
                    setConfig({ ...config, descuento_socio_pct: Number(e.target.value) })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Comisión Chofer (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={config.comision_chofer_pct}
                  onChange={(e) =>
                    setConfig({ ...config, comision_chofer_pct: Number(e.target.value) })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Seña sugerida (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={config.sena_porcentaje}
                  onChange={(e) =>
                    setConfig({ ...config, sena_porcentaje: Number(e.target.value) })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Modo de Asignación</label>
                <select
                  value={config.modo_asignacion}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      modo_asignacion: e.target.value as TurismoConfig['modo_asignacion'],
                    })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                >
                  <option value="ambos">Ambos (Postulación + Admin)</option>
                  <option value="manual_admin">Solo Asignación Manual Admin</option>
                  <option value="postulacion_choferes">Postulación de Choferes Habilitados</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">
                  Anticipación mínima (horas)
                </label>
                <input
                  type="number"
                  min={0}
                  value={config.anticipacion_min_horas}
                  onChange={(e) =>
                    setConfig({ ...config, anticipacion_min_horas: Number(e.target.value) })
                  }
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">
                WhatsApp Coordinación Turística (ej: 5493794001234)
              </label>
              <input
                type="text"
                value={config.whatsapp_contacto || ''}
                onChange={(e) => setConfig({ ...config, whatsapp_contacto: e.target.value })}
                placeholder="+54 9 379 ..."
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">Mensaje de Bienvenida</label>
              <textarea
                rows={2}
                value={config.mensaje_bienvenida || ''}
                onChange={(e) => setConfig({ ...config, mensaje_bienvenida: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white outline-none resize-none"
              />
            </div>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">Política de Cancelación</label>
              <textarea
                rows={2}
                value={config.politica_cancelacion || ''}
                onChange={(e) => setConfig({ ...config, politica_cancelacion: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(13,110,253,0.3)] disabled:opacity-50"
            >
              {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
              Guardar Configuración Turismo
            </button>
          </div>
        </form>
      )}

      {/* ── SUBTAB 2: PAQUETES / DESTINOS ── */}
      {subTab === 'paquetes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-zinc-400">
              Creá y administrá destinos, excursiones de pesca, city tours y traslados especiales.
            </p>
            <button
              onClick={openNewPaquete}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-blue-500/20"
            >
              <PlusCircle size={16} /> Nuevo Paquete / Destino
            </button>
          </div>

          {paquetes.length === 0 ? (
            <div className="bg-zinc-900/50 border border-white/5 rounded-2xl p-10 text-center space-y-2">
              <Compass size={36} className="text-zinc-600 mx-auto" />
              <p className="text-zinc-400 font-bold text-sm">Todavía no hay paquetes cargados</p>
              <p className="text-zinc-500 text-xs">
                Cargá tus primeros destinos turísticos y luego activá el módulo en Configuración.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {paquetes.map((p) => (
                <div
                  key={p.id}
                  className="bg-zinc-900/70 border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex gap-4">
                    <div className="w-24 h-24 rounded-xl overflow-hidden bg-zinc-950 border border-white/10 shrink-0 flex items-center justify-center">
                      {p.imagen_url ? (
                        <img
                          src={p.imagen_url}
                          alt={p.titulo}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Compass size={28} className="text-teal-500/50" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
                          {p.categoria}
                        </span>
                        {p.destacado && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 flex items-center gap-0.5">
                            <Star size={10} className="fill-current" /> Destacado
                          </span>
                        )}
                      </div>
                      <h4 className="text-white font-black text-base truncate">{p.titulo}</h4>
                      <p className="text-xs text-zinc-400 truncate">
                        {p.destino_nombre} {p.duracion_estimada ? `• ${p.duracion_estimada}` : ''}
                      </p>
                      <p className="text-sm font-black text-emerald-400">
                        {p.tipo_precio === 'a_cotizar'
                          ? 'A cotizar'
                          : `${formatPrecioARS(Number(p.precio_base))} ${
                              p.tipo_precio === 'por_persona' ? '/ pax' : ''
                            }`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-white/10 gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={p.activo}
                      onClick={() => handleTogglePaqueteActivo(p)}
                      className="inline-flex items-center gap-2.5 text-xs font-bold"
                    >
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          p.activo ? 'bg-emerald-500' : 'bg-zinc-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${
                            p.activo ? 'translate-x-4' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                      <span className={p.activo ? 'text-emerald-400' : 'text-zinc-500'}>
                        {p.activo ? 'Publicado' : 'Pausado'}
                      </span>
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEditPaquete(p)}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300"
                        title="Editar"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        onClick={() => handleDeletePaquete(p.id)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                        title="Eliminar"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── SUBTAB 3: SOLICITUDES / RESERVAS ── */}
      {subTab === 'solicitudes' && (
        <div className="space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[
              'todos',
              'pendiente',
              'cotizada',
              'confirmada',
              'asignada',
              'en_curso',
              'finalizada',
              'cancelada',
            ].map((st) => (
              <button
                key={st}
                onClick={() => setFiltroEstado(st)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase whitespace-nowrap border transition ${
                  filtroEstado === st
                    ? 'bg-[#0D6EFD] text-white border-blue-400'
                    : 'bg-zinc-900/70 text-zinc-400 border-white/10 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {solicitudesFiltradas.length === 0 ? (
            <div className="bg-zinc-900/50 border border-white/5 rounded-2xl p-10 text-center text-zinc-400 text-sm">
              No hay solicitudes turísticas con este filtro.
            </div>
          ) : (
            <div className="space-y-3">
              {solicitudesFiltradas.map((s) => {
                const isEditing = editSolId === s.id;
                const cleanPhone = (s.cliente?.telefono || '').replace(/[^\d]/g, '');
                return (
                  <div
                    key={s.id}
                    className="bg-zinc-900/70 border border-white/10 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border ${
                              ESTADO_BADGE[s.estado] || 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {s.estado}
                          </span>
                          <span className="text-xs text-zinc-400 inline-flex items-center gap-1">
                            <Calendar size={12} /> {s.fecha_salida} • {String(s.hora_salida).slice(0, 5)} hs
                          </span>
                          {s.es_socio_vip && (
                            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                              ⭐ Socio VIP (-{Math.round(Number(s.descuento_aplicado_pct))}%)
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-black text-white">{s.titulo_servicio}</h4>
                        <p className="text-xs text-zinc-300">
                          <strong>Pasajero:</strong> {s.cliente?.nombre || 'Cliente'}{' '}
                          {s.cliente?.telefono ? `(${s.cliente.telefono})` : ''}
                        </p>
                        <p className="text-xs text-zinc-400">
                          <strong>Retiro:</strong> {s.punto_retiro} → <strong>Destino:</strong>{' '}
                          {s.destino_texto} • <Users size={12} className="inline" />{' '}
                          {s.cantidad_pasajeros} pax
                          {s.requiere_equipaje_extra ? ' • 🎣 Equipaje extra / pesca' : ''}
                        </p>
                        {s.observaciones && (
                          <p className="text-xs text-zinc-400 italic">“{s.observaciones}”</p>
                        )}
                        {s.chofer && (
                          <p className="text-xs text-cyan-300 font-semibold">
                            Chofer asignado: {s.chofer.usuarios?.nombre || 'Chofer'} •{' '}
                            {s.chofer.vehiculo} ({s.chofer.patente})
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="text-right">
                          <span className="text-[11px] text-zinc-500 block">
                            {s.precio_final != null ? 'Precio Final' : 'Estimado'}
                          </span>
                          <span className="text-lg font-black text-emerald-400">
                            {s.precio_final != null
                              ? formatPrecioARS(Number(s.precio_final))
                              : s.precio_estimado != null
                                ? formatPrecioARS(Number(s.precio_estimado))
                                : 'A cotizar'}
                          </span>
                        </div>

                        <div className="flex gap-2">
                          {cleanPhone && (
                            <a
                              href={`https://wa.me/${cleanPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 rounded-xl bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30"
                              title="WhatsApp al pasajero"
                            >
                              <MessageCircle size={16} />
                            </a>
                          )}
                          <button
                            onClick={() => (isEditing ? setEditSolId(null) : openManageSolicitud(s))}
                            className="px-3.5 py-2 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white text-xs font-black"
                          >
                            {isEditing ? 'Cerrar' : 'Gestionar'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Postulaciones de choferes */}
                    {s.postulaciones && s.postulaciones.length > 0 && (
                      <div className="pt-3 border-t border-white/10 space-y-2">
                        <p className="text-[11px] font-black uppercase tracking-wider text-teal-400">
                          Choferes Postulados ({s.postulaciones.length})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {s.postulaciones.map((post) => (
                            <div
                              key={post.id}
                              className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate">
                                  {post.chofer?.usuarios?.nombre || 'Chofer'}
                                </p>
                                <p className="text-[11px] text-zinc-400 truncate">
                                  {post.chofer?.vehiculo} ({post.chofer?.patente})
                                </p>
                                {post.mensaje && (
                                  <p className="text-[11px] text-zinc-500 truncate">{post.mensaje}</p>
                                )}
                              </div>
                              {post.estado === 'pendiente' && !s.chofer_id ? (
                                <button
                                  onClick={() => handleAprobarPostulacion(s.id, post.chofer_id)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0"
                                >
                                  Asignar
                                </button>
                              ) : (
                                <span className="text-[10px] font-bold uppercase text-zinc-400">
                                  {post.estado}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Panel edición rápida */}
                    {isEditing && (
                      <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="text-[11px] text-zinc-400 block mb-1">Estado</label>
                          <select
                            value={solEstadoDraft}
                            onChange={(e) => setSolEstadoDraft(e.target.value)}
                            className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                          >
                            <option value="pendiente">Pendiente</option>
                            <option value="cotizada">Cotizada</option>
                            <option value="confirmada">Confirmada (abre a choferes)</option>
                            <option value="asignada">Asignada</option>
                            <option value="en_curso">En curso</option>
                            <option value="finalizada">Finalizada</option>
                            <option value="cancelada">Cancelada</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-zinc-400 block mb-1">
                            Precio Final ($)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={solPrecioDraft}
                            onChange={(e) => setSolPrecioDraft(e.target.value)}
                            placeholder="Ej: 65000"
                            className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-zinc-400 block mb-1">
                            Asignar Chofer Habilitado
                          </label>
                          <select
                            value={solChoferDraft}
                            onChange={(e) => setSolChoferDraft(e.target.value)}
                            className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                          >
                            <option value="">Sin chofer asignado</option>
                            {choferesHabilitados.map((ch) => (
                              <option key={ch.chofer_id} value={ch.chofer_id}>
                                {ch.usuario?.nombre || 'Chofer'} — {ch.tipo_vehiculo || ch.vehiculo}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          onClick={() => handleUpdateSolicitud(s.id)}
                          disabled={saving}
                          className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black disabled:opacity-50"
                        >
                          {saving ? 'Guardando...' : 'Guardar y Notificar'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── SUBTAB 4: CHOFERES HABILITADOS ── */}
      {subTab === 'choferes' && (
        <div className="space-y-3">
          <p className="text-xs sm:text-sm text-zinc-400">
            Habilitá los choferes autorizados para realizar traslados turísticos y detallá el tipo de
            vehículo o equipamiento que admiten.
          </p>
          {choferes.length === 0 ? (
            <div className="bg-zinc-900/50 border border-white/5 rounded-2xl p-8 text-center text-zinc-400 text-sm">
              No hay choferes registrados en la organización.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {choferes.map((ch) => (
                <div
                  key={ch.chofer_id}
                  className="bg-zinc-900/70 border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-black text-white truncate">
                          {ch.usuario?.nombre || ch.usuario?.email || 'Chofer'}
                        </p>
                        {ch.solicitud_pendiente && !ch.habilitado && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Solicitó habilitación
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {ch.tipo_vehiculo || ch.vehiculo || 'Vehículo sin detallar'}{' '}
                        {ch.patente ? `(${ch.patente})` : ''} • {ch.capacidad_pasajeros} pax
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {ch.acepta_equipo_pesca && (
                          <span className="text-[11px] px-2 py-0.5 rounded-lg bg-teal-500/15 text-teal-300 border border-teal-500/30">
                            Acepta equipo de pesca
                          </span>
                        )}
                        {ch.idiomas && (
                          <span className="text-[11px] px-2 py-0.5 rounded-lg bg-white/5 text-zinc-300">
                            Idiomas: {ch.idiomas}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={ch.habilitado}
                      onClick={() => handleQuickToggleChofer(ch)}
                      className="inline-flex items-center gap-2 text-xs font-bold shrink-0"
                    >
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          ch.habilitado ? 'bg-emerald-500' : 'bg-zinc-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${
                            ch.habilitado ? 'translate-x-4' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                      <span className={ch.habilitado ? 'text-emerald-400' : 'text-zinc-500'}>
                        {ch.habilitado ? 'Habilitado' : 'Inactivo'}
                      </span>
                    </button>
                  </div>

                  <div className="flex justify-end pt-2 border-t border-white/5">
                    <button
                      onClick={() => setEditingChofer({ ...ch })}
                      className="text-xs font-bold text-blue-400 hover:text-blue-300"
                    >
                      Configurar detalles
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── MODAL ALTA / EDICIÓN PAQUETE ── */}
      {showPaqueteModal && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-white/10 rounded-3xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">
                {editingPaqueteId ? 'Editar Paquete Turístico' : 'Nuevo Paquete / Destino'}
              </h3>
              <button
                onClick={() => setShowPaqueteModal(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <XCircle size={22} />
              </button>
            </div>

            <form onSubmit={handleSavePaquete} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Título *</label>
                  <input
                    required
                    type="text"
                    value={paqueteForm.titulo}
                    onChange={(e) => setPaqueteForm({ ...paqueteForm, titulo: e.target.value })}
                    placeholder="Ej: Jornada de Pesca — Paso de la Patria"
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Categoría *</label>
                  <select
                    value={paqueteForm.categoria}
                    onChange={(e) => setPaqueteForm({ ...paqueteForm, categoria: e.target.value })}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    {config.categorias_activas.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Destino *</label>
                  <input
                    required
                    type="text"
                    value={paqueteForm.destino_nombre}
                    onChange={(e) =>
                      setPaqueteForm({ ...paqueteForm, destino_nombre: e.target.value })
                    }
                    placeholder="Ej: Paso de la Patria, Corrientes"
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Duración Estimada</label>
                  <input
                    type="text"
                    value={paqueteForm.duracion_estimada || ''}
                    onChange={(e) =>
                      setPaqueteForm({ ...paqueteForm, duracion_estimada: e.target.value })
                    }
                    placeholder="Ej: Jornada completa (8 hs)"
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Descripción</label>
                <textarea
                  rows={2}
                  value={paqueteForm.descripcion || ''}
                  onChange={(e) => setPaqueteForm({ ...paqueteForm, descripcion: e.target.value })}
                  placeholder="Resumen atractivo del servicio turístico..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white resize-none"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Itinerario / Detalles</label>
                <textarea
                  rows={2}
                  value={paqueteForm.itinerario || ''}
                  onChange={(e) => setPaqueteForm({ ...paqueteForm, itinerario: e.target.value })}
                  placeholder="Paradas, horarios sugeridos, qué llevar..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Modalidad Precio</label>
                  <select
                    value={paqueteForm.tipo_precio}
                    onChange={(e) =>
                      setPaqueteForm({
                        ...paqueteForm,
                        tipo_precio: e.target.value as TurismoPaqueteInput['tipo_precio'],
                      })
                    }
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    <option value="fijo">Tarifa fija por móvil</option>
                    <option value="por_persona">Precio por pasajero</option>
                    <option value="a_cotizar">A cotizar</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Precio Base ($)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={paqueteForm.tipo_precio === 'a_cotizar'}
                    value={paqueteForm.precio_base}
                    onChange={(e) =>
                      setPaqueteForm({ ...paqueteForm, precio_base: Number(e.target.value) })
                    }
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white disabled:opacity-40"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Capacidad Máx. Pax</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={paqueteForm.capacidad_max}
                    onChange={(e) =>
                      setPaqueteForm({ ...paqueteForm, capacidad_max: Number(e.target.value) })
                    }
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              {/* Imagen portada */}
              <div className="space-y-2">
                <label className="text-xs text-zinc-400 block">
                  Foto de Portada (subida optimizada a WebP o URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={paqueteForm.imagen_url || ''}
                    onChange={(e) => setPaqueteForm({ ...paqueteForm, imagen_url: e.target.value })}
                    placeholder="https://..."
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white flex-1"
                  />
                  <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer shrink-0">
                    {uploadingImg ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Upload size={15} />
                    )}
                    {uploadingImg ? 'Subiendo...' : 'Subir Foto'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {uploadStatus && (
                  <p
                    className={`text-xs font-bold ${
                      uploadStatus.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {uploadStatus.text}
                  </p>
                )}

                {paqueteForm.imagen_url && (
                  <div className="relative h-36 w-full rounded-2xl overflow-hidden border border-white/10 bg-zinc-900">
                    <img
                      src={paqueteForm.imagen_url}
                      alt="Vista previa portada"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPaqueteForm({ ...paqueteForm, imagen_url: '' });
                        setUploadStatus(null);
                      }}
                      className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 hover:bg-red-600 text-white text-[11px] font-bold"
                    >
                      Quitar foto
                    </button>
                  </div>
                )}
              </div>

              {/* Toggles de inclusión */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  { key: 'incluye_ida_vuelta' as const, label: 'Ida y vuelta' },
                  { key: 'incluye_espera' as const, label: 'Incluye espera' },
                  { key: 'incluye_peajes' as const, label: 'Peajes' },
                  { key: 'destacado' as const, label: 'Destacado' },
                ].map((opt) => {
                  const active = Boolean(paqueteForm[opt.key]);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPaqueteForm({ ...paqueteForm, [opt.key]: !active })}
                      className={`flex items-center justify-center gap-1.5 p-2.5 rounded-xl border font-bold transition ${
                        active
                          ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <span>{active ? '✓' : '+'}</span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPaqueteModal(false)}
                  className="flex-1 py-3 rounded-xl bg-zinc-800 text-zinc-300 font-bold text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImg}
                  className="flex-[2] py-3 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white font-black text-sm disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : editingPaqueteId ? 'Guardar Cambios' : 'Crear Paquete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL CONFIGURACIÓN CHOFER TURISMO ── */}
      {editingChofer && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveChoferModal}
            className="bg-zinc-950 border border-white/10 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">
                Perfil Turístico — {editingChofer.usuario?.nombre}
              </h3>
              <button
                type="button"
                onClick={() => setEditingChofer(null)}
                className="text-zinc-400 hover:text-white"
              >
                <XCircle size={20} />
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={editingChofer.habilitado}
              onClick={() =>
                setEditingChofer({ ...editingChofer, habilitado: !editingChofer.habilitado })
              }
              className="w-full flex items-center justify-between p-3.5 rounded-xl bg-zinc-900 border border-zinc-800"
            >
              <span className="text-sm font-bold text-white">Habilitado para Turismo</span>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  editingChofer.habilitado ? 'bg-emerald-500' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform ${
                    editingChofer.habilitado ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">Tipo de Vehículo</label>
              <input
                type="text"
                value={editingChofer.tipo_vehiculo || ''}
                onChange={(e) =>
                  setEditingChofer({ ...editingChofer, tipo_vehiculo: e.target.value })
                }
                placeholder="Ej: Camioneta 4x4, SUV, Sedán amplio"
                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Capacidad Pasajeros</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={editingChofer.capacidad_pasajeros}
                  onChange={(e) =>
                    setEditingChofer({
                      ...editingChofer,
                      capacidad_pasajeros: Number(e.target.value),
                    })
                  }
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1">Idiomas</label>
                <input
                  type="text"
                  value={editingChofer.idiomas || ''}
                  onChange={(e) =>
                    setEditingChofer({ ...editingChofer, idiomas: e.target.value })
                  }
                  placeholder="Ej: ES / PT / EN"
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={editingChofer.acepta_equipo_pesca}
              onClick={() =>
                setEditingChofer({
                  ...editingChofer,
                  acepta_equipo_pesca: !editingChofer.acepta_equipo_pesca,
                })
              }
              className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-xs font-bold transition ${
                editingChofer.acepta_equipo_pesca
                  ? 'bg-teal-500/15 border-teal-400/40 text-teal-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              <span className="text-left flex-1 min-w-0">
                Acepta equipo de pesca / porta-cañas / conservadoras
              </span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  editingChofer.acepta_equipo_pesca ? 'bg-teal-500' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${
                    editingChofer.acepta_equipo_pesca ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            <div>
              <label className="text-xs text-zinc-400 block mb-1">Notas internas</label>
              <textarea
                rows={2}
                value={editingChofer.notas_admin || ''}
                onChange={(e) =>
                  setEditingChofer({ ...editingChofer, notas_admin: e.target.value })
                }
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white font-black text-sm disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Guardar Perfil Turístico'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
