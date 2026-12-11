import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Compass,
  Calendar,
  MapPin,
  Users,
  Loader2,
  XCircle,
  MessageCircle,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Car,
  Star,
  Sparkles,
} from 'lucide-react';
import {
  getTurismoConfig,
  getTurismoPaquetes,
  getMisSolicitudesTurismo,
  createTurismoSolicitud,
  cancelarSolicitudTurismo,
} from '../../services/turismoApi';
import type { TurismoConfig, TurismoPaquete, TurismoSolicitud } from '../../types/turismo';
import TurismoPaqueteCard, { formatPrecioARS } from './TurismoPaqueteCard';

interface TurismoClienteTabProps {
  esSocioVip?: boolean;
  whatsappFallback?: string | null;
}

const ESTADO_LABELS: Record<string, { label: string; style: string }> = {
  pendiente: { label: 'Pendiente de revisión', style: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  cotizada: { label: 'Cotizada', style: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  confirmada: { label: 'Confirmada', style: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  asignada: { label: 'Chofer asignado', style: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
  en_curso: { label: 'En viaje', style: 'bg-teal-500/20 text-teal-300 border-teal-500/30' },
  finalizada: { label: 'Finalizada', style: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  cancelada: { label: 'Cancelada', style: 'bg-red-500/20 text-red-300 border-red-500/30' },
};

export default function TurismoClienteTab({
  esSocioVip = false,
  whatsappFallback = null,
}: TurismoClienteTabProps) {
  const [subTab, setSubTab] = useState<'explorar' | 'reservas'>('explorar');
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<TurismoConfig | null>(null);
  const [paquetes, setPaquetes] = useState<TurismoPaquete[]>([]);
  const [solicitudes, setSolicitudes] = useState<TurismoSolicitud[]>([]);
  const [categoriaActiva, setCategoriaActiva] = useState<string>('Todos');

  // Modal reserva / cotización
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPaquete, setSelectedPaquete] = useState<TurismoPaquete | null>(null);
  const [esPersonalizado, setEsPersonalizado] = useState(false);
  const [fechaSalida, setFechaSalida] = useState('');
  const [horaSalida, setHoraSalida] = useState('08:00');
  const [puntoRetiro, setPuntoRetiro] = useState('');
  const [destinoCustom, setDestinoCustom] = useState('');
  const [cantidadPasajeros, setCantidadPasajeros] = useState(2);
  const [requiereEquipaje, setRequiereEquipaje] = useState(false);
  const [observaciones, setObservaciones] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cfg, paqs, sols] = await Promise.all([
        getTurismoConfig(),
        getTurismoPaquetes().catch(() => []),
        getMisSolicitudesTurismo().catch(() => []),
      ]);
      setConfig(cfg);
      setPaquetes(paqs || []);
      setSolicitudes(sols || []);
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo cargar la sección Turismo.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openPaqueteModal = (paquete: TurismoPaquete) => {
    setSelectedPaquete(paquete);
    setEsPersonalizado(false);
    setDestinoCustom(paquete.destino_nombre);
    setCantidadPasajeros(Math.min(2, paquete.capacidad_max));
    setRequiereEquipaje(paquete.categoria.toLowerCase().includes('pesca'));
    setObservaciones('');
    setModalOpen(true);
  };

  const openPersonalizadoModal = () => {
    setSelectedPaquete(null);
    setEsPersonalizado(true);
    setDestinoCustom('');
    setCantidadPasajeros(2);
    setRequiereEquipaje(false);
    setObservaciones('');
    setModalOpen(true);
  };

  const calcularEstimadoModal = () => {
    if (!selectedPaquete || selectedPaquete.tipo_precio === 'a_cotizar') return null;
    const base =
      selectedPaquete.tipo_precio === 'por_persona'
        ? Number(selectedPaquete.precio_base) * cantidadPasajeros
        : Number(selectedPaquete.precio_base);
    const desc = esSocioVip ? Number(config?.descuento_socio_pct || 0) : 0;
    return base * (1 - desc / 100);
  };

  const handleSubmitSolicitud = async (e: FormEvent) => {
    e.preventDefault();
    if (!fechaSalida || !horaSalida || !puntoRetiro.trim()) return;
    if (esPersonalizado && !destinoCustom.trim()) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      await createTurismoSolicitud({
        paquete_id: selectedPaquete?.id || null,
        es_personalizado: esPersonalizado,
        titulo_servicio: selectedPaquete
          ? selectedPaquete.titulo
          : `Viaje Turístico a ${destinoCustom.trim()}`,
        fecha_salida: fechaSalida,
        hora_salida: horaSalida,
        punto_retiro: puntoRetiro.trim(),
        destino_texto: selectedPaquete ? selectedPaquete.destino_nombre : destinoCustom.trim(),
        cantidad_pasajeros: cantidadPasajeros,
        requiere_equipaje_extra: requiereEquipaje,
        observaciones: observaciones.trim() || undefined,
      });

      setModalOpen(false);
      setSubTab('reservas');
      const updated = await getMisSolicitudesTurismo();
      setSolicitudes(updated);
      setFeedback({
        type: 'ok',
        text: '¡Solicitud turística enviada! Te notificaremos al confirmar chofer y horario.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.response?.data?.detail || 'No se pudo enviar la solicitud turística.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelar = async (id: string) => {
    if (!window.confirm('¿Deseás cancelar esta solicitud turística?')) return;
    try {
      await cancelarSolicitudTurismo(id);
      const updated = await getMisSolicitudesTurismo();
      setSolicitudes(updated);
      setFeedback({ type: 'ok', text: 'Solicitud cancelada correctamente.' });
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.response?.data?.detail || 'No se pudo cancelar la solicitud.',
      });
    }
  };

  if (loading) {
    return (
      <div className="glass-panel rounded-[2rem] p-12 flex flex-col items-center justify-center">
        <Loader2 className="animate-spin text-teal-400 mb-3" size={32} />
        <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
          Cargando experiencias Turismo UBI...
        </p>
      </div>
    );
  }

  const categorias = [
    'Todos',
    ...(config?.categorias_activas?.length
      ? config.categorias_activas
      : Array.from(new Set(paquetes.map((p) => p.categoria)))),
  ];
  const paquetesFiltrados =
    categoriaActiva === 'Todos'
      ? paquetes
      : paquetes.filter((p) => p.categoria === categoriaActiva);

  const descuentoSocioPct = Number(config?.descuento_socio_pct || 0);
  const waPhone = (config?.whatsapp_contacto || whatsappFallback || '').replace(/[^\d]/g, '');
  const estimadoModal = calcularEstimadoModal();

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
      {/* Banner superior */}
      <div className="glass-panel rounded-[2rem] p-6 relative overflow-hidden border border-teal-400/20">
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-teal-500/20 blur-[60px] rounded-full pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-teal-300">
              <Compass size={14} /> UBI Turismo y Experiencias
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Destinos &amp; Traslados Turísticos
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-2xl">
              {config?.mensaje_bienvenida ||
                'Traslados privados con choferes habilitados a destinos turísticos, excursiones de pesca y viajes al interior.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {esSocioVip && descuentoSocioPct > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-black">
                <Star size={14} className="fill-current" />
                Socio VIP: -{Math.round(descuentoSocioPct)}% OFF
              </span>
            )}
            <button
              onClick={openPersonalizadoModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white text-xs font-black uppercase tracking-wider shadow-[0_0_15px_rgba(13,110,253,0.35)] active:scale-95 transition"
            >
              <PlusCircle size={15} /> Viaje a Medida
            </button>
          </div>
        </div>

        {/* Sub-navegación */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-white/10">
          <div className="flex gap-2">
            <button
              onClick={() => setSubTab('explorar')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                subTab === 'explorar'
                  ? 'bg-[#0D6EFD] text-white shadow-lg shadow-blue-500/20'
                  : 'bg-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              Explorar Destinos
            </button>
            <button
              onClick={() => setSubTab('reservas')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                subTab === 'reservas'
                  ? 'bg-[#0D6EFD] text-white shadow-lg shadow-blue-500/20'
                  : 'bg-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              Mis Reservas ({solicitudes.length})
            </button>
          </div>

          {waPhone && (
            <a
              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                'Hola, quiero consultar por un traslado turístico de UBI.'
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition"
            >
              <MessageCircle size={15} /> WhatsApp Turismo
            </a>
          )}
        </div>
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

      {/* SUBTAB EXPLORAR */}
      {subTab === 'explorar' && (
        <div className="space-y-4">
          {/* Filtros de categoría */}
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
            {categorias.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoriaActiva(cat)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition border ${
                  categoriaActiva === cat
                    ? 'bg-teal-500/25 text-teal-200 border-teal-400/50'
                    : 'bg-zinc-900/70 text-zinc-400 border-white/10 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {paquetesFiltrados.length === 0 ? (
            <div className="glass-panel rounded-3xl p-10 text-center space-y-3">
              <Sparkles size={32} className="text-teal-400 mx-auto" />
              <h3 className="text-base font-black text-white">
                ¿Buscás un destino turístico específico?
              </h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Todavía no hay paquetes publicados en esta categoría, pero podés solicitarnos un
                traslado turístico a medida.
              </p>
              <button
                onClick={openPersonalizadoModal}
                className="px-5 py-2.5 rounded-xl bg-[#0D6EFD] text-white text-xs font-black"
              >
                Cotizar Viaje a Medida
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {paquetesFiltrados.map((p) => (
                <TurismoPaqueteCard
                  key={p.id}
                  paquete={p}
                  esSocioVip={esSocioVip}
                  descuentoSocioPct={descuentoSocioPct}
                  onSelect={openPaqueteModal}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB MIS RESERVAS */}
      {subTab === 'reservas' && (
        <div className="space-y-4">
          {solicitudes.length === 0 ? (
            <div className="glass-panel rounded-3xl p-10 text-center space-y-2">
              <Calendar size={32} className="text-zinc-500 mx-auto" />
              <p className="text-sm font-bold text-zinc-300">
                Aún no tenés solicitudes turísticas registradas.
              </p>
              <button
                onClick={() => setSubTab('explorar')}
                className="mt-2 px-4 py-2 rounded-xl bg-[#0D6EFD] text-white text-xs font-black"
              >
                Ver Destinos
              </button>
            </div>
          ) : (
            solicitudes.map((s) => {
              const est = ESTADO_LABELS[s.estado] || {
                label: s.estado,
                style: 'bg-zinc-800 text-zinc-300 border-zinc-700',
              };
              const puedeCancelar = !['en_curso', 'finalizada', 'cancelada'].includes(s.estado);

              return (
                <div
                  key={s.id}
                  className="glass-panel rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/10"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border ${est.style}`}
                      >
                        {est.label}
                      </span>
                      <span className="text-xs text-zinc-400 inline-flex items-center gap-1">
                        <Calendar size={12} /> {s.fecha_salida} • {String(s.hora_salida).slice(0, 5)} hs
                      </span>
                    </div>
                    <h4 className="text-lg font-black text-white">{s.titulo_servicio}</h4>
                    <p className="text-xs text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="text-teal-400" /> {s.punto_retiro} →{' '}
                        {s.destino_texto}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={12} className="text-cyan-400" /> {s.cantidad_pasajeros} pax
                      </span>
                    </p>
                    {s.chofer && (
                      <p className="text-xs text-cyan-300 font-semibold flex items-center gap-1.5 pt-1">
                        <Car size={14} /> Chofer: {s.chofer.usuarios?.nombre || 'Asignado'} •{' '}
                        {s.chofer.vehiculo} ({s.chofer.patente})
                      </p>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <div className="text-right">
                      {s.es_socio_vip && Number(s.descuento_aplicado_pct) > 0 && (
                        <span className="text-[11px] text-amber-300 font-bold block">
                          -{Math.round(Number(s.descuento_aplicado_pct))}% Socio VIP
                        </span>
                      )}
                      <span className="text-xl font-black text-emerald-400">
                        {s.precio_final != null
                          ? formatPrecioARS(Number(s.precio_final))
                          : s.precio_estimado != null
                            ? formatPrecioARS(Number(s.precio_estimado))
                            : 'A cotizar'}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      {puedeCancelar && (
                        <button
                          onClick={() => handleCancelar(s.id)}
                          className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold"
                        >
                          Cancelar
                        </button>
                      )}
                      {waPhone && (
                        <a
                          href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                            `Hola, consulto por mi solicitud turística "${s.titulo_servicio}" del ${s.fecha_salida}.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle size={14} /> Consultar
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MODAL RESERVA / COTIZACIÓN */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-white/10 rounded-3xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-black uppercase tracking-widest text-teal-400">
                  {esPersonalizado ? 'Cotización Personalizada' : selectedPaquete?.categoria}
                </span>
                <h3 className="text-xl font-black text-white mt-0.5">
                  {esPersonalizado ? 'Viaje Turístico a Medida' : selectedPaquete?.titulo}
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <XCircle size={22} />
              </button>
            </div>

            {selectedPaquete?.itinerario && (
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-zinc-300 space-y-1">
                <p className="font-black uppercase text-[10px] tracking-wider text-teal-300">
                  Itinerario / Detalles
                </p>
                <p className="whitespace-pre-line">{selectedPaquete.itinerario}</p>
              </div>
            )}

            <form onSubmit={handleSubmitSolicitud} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Fecha de salida *</label>
                  <input
                    required
                    type="date"
                    value={fechaSalida}
                    onChange={(e) => setFechaSalida(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Hora de retiro *</label>
                  <input
                    required
                    type="time"
                    value={horaSalida}
                    onChange={(e) => setHoraSalida(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Punto de retiro *</label>
                <input
                  required
                  type="text"
                  value={puntoRetiro}
                  onChange={(e) => setPuntoRetiro(e.target.value)}
                  placeholder="Ej: Hotel de Turismo / Aeropuerto / Domicilio"
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                />
              </div>

              {esPersonalizado && (
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Destino deseado *</label>
                  <input
                    required
                    type="text"
                    value={destinoCustom}
                    onChange={(e) => setDestinoCustom(e.target.value)}
                    placeholder="Ej: Esteros del Iberá / Itatí / Empedrado"
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">
                    Pasajeros (máx. {selectedPaquete?.capacidad_max || 12})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedPaquete?.capacidad_max || 12}
                    value={cantidadPasajeros}
                    onChange={(e) => setCantidadPasajeros(Number(e.target.value))}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={requiereEquipaje}
                  onClick={() => setRequiereEquipaje(!requiereEquipaje)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition ${
                    requiereEquipaje
                      ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <span className="truncate">Equipaje grande / Pesca</span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      requiereEquipaje ? 'bg-teal-500' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${
                        requiereEquipaje ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Observaciones</label>
                <textarea
                  rows={2}
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Horarios de regreso, paradas intermedias, equipaje especial..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white resize-none"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                <div>
                  <span className="text-xs text-zinc-300 block">Importe estimado</span>
                  {esSocioVip && descuentoSocioPct > 0 && estimadoModal != null && (
                    <span className="text-[11px] font-bold text-amber-300">
                      Incluye -{Math.round(descuentoSocioPct)}% Socio VIP
                    </span>
                  )}
                </div>
                <span className="text-xl font-black text-emerald-400">
                  {estimadoModal != null ? formatPrecioARS(estimadoModal) : 'A cotizar'}
                </span>
              </div>

              {config?.politica_cancelacion && (
                <p className="text-[11px] text-zinc-500">{config.politica_cancelacion}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white font-black text-sm shadow-[0_0_20px_rgba(13,110,253,0.35)] disabled:opacity-50"
              >
                {submitting ? 'Enviando solicitud...' : 'Confirmar Solicitud Turística'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
