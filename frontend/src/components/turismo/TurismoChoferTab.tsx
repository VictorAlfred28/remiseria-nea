import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Compass,
  Calendar,
  MapPin,
  Users,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ShieldCheck,
  Clock,
  Play,
  Flag,
} from 'lucide-react';
import {
  getChoferTurismoEstado,
  solicitarHabilitacionTurismo,
  getChoferTurismoOportunidades,
  postularTurismo,
  getChoferTurismoMisViajes,
  updateChoferTurismoViajeEstado,
  getTurismoPaquetes,
} from '../../services/turismoApi';
import type {
  TurismoChoferEstadoResponse,
  TurismoPaquete,
  TurismoSolicitud,
} from '../../types/turismo';
import TurismoPaqueteCard, { formatPrecioARS } from './TurismoPaqueteCard';

export default function TurismoChoferTab() {
  const [subTab, setSubTab] = useState<'oportunidades' | 'mis_viajes' | 'tarifario'>('oportunidades');
  const [loading, setLoading] = useState(true);
  const [estadoInfo, setEstadoInfo] = useState<TurismoChoferEstadoResponse | null>(null);
  const [oportunidades, setOportunidades] = useState<TurismoSolicitud[]>([]);
  const [misViajes, setMisViajes] = useState<TurismoSolicitud[]>([]);
  const [paquetes, setPaquetes] = useState<TurismoPaquete[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form solicitud habilitación
  const [tipoVehiculo, setTipoVehiculo] = useState('');
  const [capacidad, setCapacidad] = useState(4);
  const [aceptaPesca, setAceptaPesca] = useState(false);
  const [idiomas, setIdiomas] = useState('');
  const [sendingHab, setSendingHab] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const st = await getChoferTurismoEstado();
      setEstadoInfo(st);

      if (st.habilitado) {
        const [ops, viajes, paqs] = await Promise.all([
          st.config.modo_asignacion !== 'manual_admin'
            ? getChoferTurismoOportunidades().catch(() => [])
            : Promise.resolve([]),
          getChoferTurismoMisViajes().catch(() => []),
          getTurismoPaquetes().catch(() => []),
        ]);
        setOportunidades(ops || []);
        setMisViajes(viajes || []);
        setPaquetes(paqs || []);
        if (st.config.modo_asignacion === 'manual_admin') {
          setSubTab('mis_viajes');
        }
      }
    } catch {
      notify('err', 'No se pudo cargar la sección Turismo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSolicitarHabilitacion = async (e: FormEvent) => {
    e.preventDefault();
    setSendingHab(true);
    try {
      await solicitarHabilitacionTurismo({
        tipo_vehiculo: tipoVehiculo.trim() || undefined,
        capacidad_pasajeros: capacidad,
        acepta_equipo_pesca: aceptaPesca,
        idiomas: idiomas.trim() || undefined,
      });
      notify('ok', 'Solicitud enviada a Administración. Te avisaremos cuando sea aprobada.');
      await loadData();
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'No se pudo enviar la solicitud.');
    } finally {
      setSendingHab(false);
    }
  };

  const handlePostular = async (solicitudId: string) => {
    setProcessingId(solicitudId);
    try {
      await postularTurismo(solicitudId);
      notify('ok', '¡Postulación enviada! Administración te notificará si te asigna el viaje.');
      const ops = await getChoferTurismoOportunidades();
      setOportunidades(ops);
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'No se pudo registrar la postulación.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCambiarEstadoViaje = async (
    solicitudId: string,
    nuevoEstado: 'en_curso' | 'finalizada'
  ) => {
    const confirmMsg =
      nuevoEstado === 'en_curso'
        ? '¿Confirmás iniciar este servicio turístico?'
        : '¿Confirmás finalizar este servicio turístico?';
    if (!window.confirm(confirmMsg)) return;

    setProcessingId(solicitudId);
    try {
      await updateChoferTurismoViajeEstado(solicitudId, nuevoEstado);
      notify(
        'ok',
        nuevoEstado === 'en_curso'
          ? 'Servicio turístico iniciado.'
          : '¡Servicio turístico finalizado!'
      );
      const viajes = await getChoferTurismoMisViajes();
      setMisViajes(viajes);
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'Error actualizando el viaje.');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="animate-spin text-teal-400 mb-3" size={32} />
        <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
          Cargando Turismo Chofer...
        </p>
      </div>
    );
  }

  if (!estadoInfo?.config?.activo || !estadoInfo?.config?.visible_choferes) {
    return (
      <div className="bg-zinc-900/60 border border-white/10 rounded-3xl p-8 text-center space-y-2">
        <Compass size={36} className="text-zinc-500 mx-auto" />
        <h3 className="text-lg font-black text-white">Módulo Turismo no activo</h3>
        <p className="text-xs text-zinc-400">
          La administración todavía no habilitó los servicios turísticos para choferes.
        </p>
      </div>
    );
  }

  // Chofer aún NO habilitado
  if (!estadoInfo.habilitado) {
    return (
      <div className="space-y-5">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/15 border-red-500/30 text-red-300'
            }`}
          >
            {feedback.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {feedback.text}
          </div>
        )}

        <div className="bg-zinc-900/70 border border-teal-400/20 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-teal-500/20 text-teal-300 border border-teal-400/30">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-white">Habilitación para Servicios Turísticos</h3>
              <p className="text-xs text-zinc-400">
                Accedé a traslados programados a Esteros, Pesca, City Tours y Aeropuerto.
              </p>
            </div>
          </div>

          {estadoInfo.solicitud_pendiente ? (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-2">
              <Clock size={16} /> Tu solicitud está pendiente de aprobación por Administración.
            </div>
          ) : (
            <form onSubmit={handleSolicitarHabilitacion} className="space-y-3 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Tipo de Vehículo</label>
                  <input
                    type="text"
                    value={tipoVehiculo}
                    onChange={(e) => setTipoVehiculo(e.target.value)}
                    placeholder="Ej: Sedán, SUV, Camioneta 4x4"
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Capacidad Pasajeros</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={capacidad}
                    onChange={(e) => setCapacidad(Number(e.target.value))}
                    className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1">Idiomas (opcional)</label>
                <input
                  type="text"
                  value={idiomas}
                  onChange={(e) => setIdiomas(e.target.value)}
                  placeholder="Ej: Español, Portugués, Inglés"
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={aceptaPesca}
                onClick={() => setAceptaPesca(!aceptaPesca)}
                className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border text-xs font-bold transition ${
                  aceptaPesca
                    ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                }`}
              >
                <span className="text-left flex-1 min-w-0">
                  Mi vehículo acepta equipo de pesca / baúl amplio
                </span>
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    aceptaPesca ? 'bg-teal-500' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${
                      aceptaPesca ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              <button
                type="submit"
                disabled={sendingHab}
                className="w-full py-3 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white font-black text-sm disabled:opacity-50"
              >
                {sendingHab ? 'Enviando...' : 'Solicitar Habilitación a Administración'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const permitePostular = estadoInfo.config.modo_asignacion !== 'manual_admin';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Compass className="text-teal-400" size={24} /> Turismo UBI
          </h2>
          <p className="text-xs text-zinc-400">
            Chofer habilitado • Comisión vigente: {estadoInfo.config.comision_chofer_pct}%
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/15 border-red-500/30 text-red-300'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          {feedback.text}
        </div>
      )}

      {/* Sub-tabs Chofer */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
        {permitePostular && (
          <button
            onClick={() => setSubTab('oportunidades')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase whitespace-nowrap transition ${
              subTab === 'oportunidades'
                ? 'bg-[#0D6EFD] text-white shadow-lg shadow-blue-500/20'
                : 'bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            Oportunidades ({oportunidades.length})
          </button>
        )}
        <button
          onClick={() => setSubTab('mis_viajes')}
          className={`px-4 py-2 rounded-xl text-xs font-black uppercase whitespace-nowrap transition ${
            subTab === 'mis_viajes'
              ? 'bg-[#0D6EFD] text-white shadow-lg shadow-blue-500/20'
              : 'bg-white/5 text-zinc-400 hover:text-white'
          }`}
        >
          Mis Viajes ({misViajes.length})
        </button>
        <button
          onClick={() => setSubTab('tarifario')}
          className={`px-4 py-2 rounded-xl text-xs font-black uppercase whitespace-nowrap transition ${
            subTab === 'tarifario'
              ? 'bg-[#0D6EFD] text-white shadow-lg shadow-blue-500/20'
              : 'bg-white/5 text-zinc-400 hover:text-white'
          }`}
        >
          Catálogo Referencia
        </button>
      </div>

      {/* OPORTUNIDADES */}
      {subTab === 'oportunidades' && permitePostular && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {oportunidades.length === 0 ? (
            <div className="md:col-span-2 bg-zinc-900/50 border border-white/5 rounded-2xl p-8 text-center text-xs text-zinc-400">
              No hay viajes turísticos disponibles para postularse en este momento.
            </div>
          ) : (
            oportunidades.map((op) => (
              <div
                key={op.id}
                className="bg-zinc-900/70 border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-teal-500/15 text-teal-300 border border-teal-500/30">
                      {op.paquete?.categoria || 'Turismo a medida'}
                    </span>
                    <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1">
                      <Calendar size={12} /> {op.fecha_salida} • {String(op.hora_salida).slice(0, 5)} hs
                    </span>
                  </div>
                  <h4 className="text-base font-black text-white">{op.titulo_servicio}</h4>
                  <p className="text-xs text-zinc-300">
                    <MapPin size={12} className="inline text-teal-400 mr-1" />
                    {op.punto_retiro} → {op.destino_texto}
                  </p>
                  <p className="text-xs text-zinc-400">
                    <Users size={12} className="inline mr-1" /> {op.cantidad_pasajeros} pasajeros
                    {op.requiere_equipaje_extra ? ' • Equipaje / Pesca' : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/10 gap-3">
                  <div>
                    <span className="text-[11px] text-zinc-400 block">Ganancia estimada</span>
                    <span className="text-lg font-black text-emerald-400">
                      {op.ganancia_estimada_chofer != null
                        ? formatPrecioARS(op.ganancia_estimada_chofer)
                        : 'A confirmar'}
                    </span>
                  </div>

                  {op.mi_postulacion_estado ? (
                    <span className="px-3.5 py-2 rounded-xl text-xs font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Postulado ({op.mi_postulacion_estado})
                    </span>
                  ) : (
                    <button
                      onClick={() => handlePostular(op.id)}
                      disabled={processingId === op.id}
                      className="px-4 py-2 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white text-xs font-black disabled:opacity-50"
                    >
                      {processingId === op.id ? 'Enviando...' : 'Postularme'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MIS VIAJES ASIGNADOS */}
      {subTab === 'mis_viajes' && (
        <div className="space-y-3">
          {misViajes.length === 0 ? (
            <div className="bg-zinc-900/50 border border-white/5 rounded-2xl p-8 text-center text-xs text-zinc-400">
              Todavía no tenés traslados turísticos asignados.
            </div>
          ) : (
            misViajes.map((v) => {
              const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                v.punto_retiro
              )}&destination=${encodeURIComponent(v.destino_texto)}`;

              return (
                <div
                  key={v.id}
                  className="bg-zinc-900/70 border border-white/10 rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-400/30">
                      {v.estado} • {v.fecha_salida} {String(v.hora_salida).slice(0, 5)} hs
                    </span>
                    {v.ganancia_estimada_chofer != null && (
                      <span className="text-sm font-black text-emerald-400">
                        Neto: {formatPrecioARS(v.ganancia_estimada_chofer)}
                      </span>
                    )}
                  </div>

                  <h4 className="text-base font-black text-white">{v.titulo_servicio}</h4>
                  <p className="text-xs text-zinc-300">
                    <strong>Pasajero:</strong> {v.cliente?.nombre || 'Cliente'}{' '}
                    {v.cliente?.telefono ? `(${v.cliente.telefono})` : ''}
                  </p>
                  <p className="text-xs text-zinc-400">
                    <strong>Retiro:</strong> {v.punto_retiro} → <strong>Destino:</strong>{' '}
                    {v.destino_texto} • {v.cantidad_pasajeros} pax
                    {v.requiere_equipaje_extra ? ' • Equipaje extra / pesca' : ''}
                  </p>
                  {v.observaciones && (
                    <p className="text-xs text-zinc-400 italic">“{v.observaciones}”</p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2">
                    {v.estado === 'asignada' && (
                      <button
                        onClick={() => handleCambiarEstadoViaje(v.id, 'en_curso')}
                        disabled={processingId === v.id}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                      >
                        <Play size={14} /> Iniciar Servicio
                      </button>
                    )}
                    {v.estado === 'en_curso' && (
                      <button
                        onClick={() => handleCambiarEstadoViaje(v.id, 'finalizada')}
                        disabled={processingId === v.id}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D6EFD] hover:bg-blue-500 text-white text-xs font-black"
                      >
                        <Flag size={14} /> Finalizar Servicio
                      </button>
                    )}
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold"
                    >
                      <ExternalLink size={14} /> Abrir en Maps
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* CATÁLOGO DE REFERENCIA */}
      {subTab === 'tarifario' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paquetes.length === 0 ? (
            <div className="md:col-span-2 bg-zinc-900/50 border border-white/5 rounded-2xl p-8 text-center text-xs text-zinc-400">
              No hay paquetes turísticos publicados aún.
            </div>
          ) : (
            paquetes.map((p) => <TurismoPaqueteCard key={p.id} paquete={p} readOnly />)
          )}
        </div>
      )}
    </div>
  );
}
