import { API_BASE_URL } from '../config';
import { useState, useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { Users, Car, Map as MapIcon, Tag, Loader2, CheckCircle2, Gift, Wallet, AlertTriangle, PlusCircle, History, Lock, Edit3, Trash2, Search, Calendar, Zap, Building, CreditCard, Store, ChevronRight, Briefcase, Truck, ClipboardList, Star, Navigation, Compass } from "lucide-react";
import TariffManager from "../components/TariffManager";
import ReservationTable from "../components/ReservationTable";
import CargaManualModal from "../components/CargaManualModal";
import EmpresasAdmin from "../components/EmpresasAdmin";
import RecaudacionAdmin from "../components/RecaudacionAdmin";
import PagosManualesAdmin from "../components/PagosManualesAdmin";
import ComerciosAdmin from "../components/ComerciosAdmin";
import { createChofer, registrarPagoChofer, updateChofer, deleteChofer } from "../services/api";
import { useAuthStore } from "../store/useAuthStore";
import { supabase } from "../lib/supabase";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import BolsaAdminTab from "../components/bolsa/BolsaAdminTab";
import SolicitudesChoferesAdmin from "../components/SolicitudesChoferesAdmin";
import FlotaAdminTab from "../components/FlotaAdminTab";
import ValidacionUsuariosAdmin from "../components/ValidacionUsuariosAdmin";
import PadronGeneralAdmin from "../components/PadronGeneralAdmin";
import CalificacionesAdmin from "../components/CalificacionesAdmin";
import MiPerfilAdmin from "../components/admin/MiPerfilAdmin";
import TurismoAdminTab from "../components/turismo/TurismoAdminTab";

// Fijar el icono de Leaflet para Vite
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

export default function AdminDashboard() {
  const { tab } = useParams();
  const [activeTab, setActiveTab] = useState(tab || "choferes");

  useEffect(() => {
    if (tab) {
      if (tab === 'validacion') {
        setActiveTab('clientes');
        setActiveClientesSubTab('gestion');
      } else {
        setActiveTab(tab);
      }
    }
  }, [tab]);
  const [activeSubTab, setActiveSubTab] = useState("validacion"); // 'caja' o 'validacion'
  const [activeSubTabChoferes, setActiveSubTabChoferes] = useState("pendientes"); // 'pendientes' o 'alta'
  const [activeFleetSubTab, setActiveFleetSubTab] = useState("control"); // 'control' o 'gestion'
  const [activeContableSubTab, setActiveContableSubTab] = useState("tarifas"); // 'tarifas', 'gestion_pagos' o 'liquidaciones'
  const [activeClientesSubTab, setActiveClientesSubTab] = useState("gestion"); // 'gestion', 'promos'
  const [activeRecursosSubTab, setActiveRecursosSubTab] = useState("choferes"); // 'choferes', 'titulares', 'fleet'
  
  // States Formularios Alta
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [vehiculo, setVehiculo] = useState('');
  const [patente, setPatente] = useState('');
  const [dni, setDni] = useState('');
  const [direccion, setDireccion] = useState('');
  const [licenciaNumero, setLicenciaNumero] = useState('');
  const [licenciaCategoria, setLicenciaCategoria] = useState('B');
  const [licenciaVencimiento, setLicenciaVencimiento] = useState('');
  const [tieneVehiculo, setTieneVehiculo] = useState(true);
  const [tipoPago, setTipoPago] = useState('comision'); // 'base' o 'comision'
  const [valorPago, setValorPago] = useState(20); // 20% por defecto
  
  // Carga y Errores
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdChofer, setCreatedChofer] = useState<{ nombre: string, email: string, password_temporal: string } | null>(null);

  // Rastreo en Vivo (Realtime)
  const { orgId } = useAuthStore();
  const [onlineDrivers, setOnlineDrivers] = useState<any[]>([]);
  const channelRef = useRef<any>(null);
  const [sosAlert, setSosAlert] = useState<any | null>(null);

  // States Formularios Promociones
  const [promoTitulo, setPromoTitulo] = useState('');
  const [promoDesc, setPromoDesc] = useState('');
  const [promoPuntos, setPromoPuntos] = useState(0);
  const [promoTipoDescuento, setPromoTipoDescuento] = useState('porcentaje');
  const [promoValorDescuento, setPromoValorDescuento] = useState(0);
  const [loadingPromo, setLoadingPromo] = useState(false);
  const [promoError, setPromoError] = useState('');
  const [promociones, setPromociones] = useState<any[]>([]);
  
  // States Historial y Liquidaciones
  const [historialGeneral, setHistorialGeneral] = useState<any[]>([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);

  // States Caja de Choferes (Finanzas)
  const [choferesFinanzas, setChoferesFinanzas] = useState<any[]>([]);

  // Modal Carga Manual
  const [showCargaManual, setShowCargaManual] = useState(false);
  const [loadingFinanzas, setLoadingFinanzas] = useState(false);
  const [selectedChofer, setSelectedChofer] = useState<any | null>(null);
  const [montoPago, setMontoPago] = useState<number>(0);
  const [tipoMovimiento, setTipoMovimiento] = useState('recarga');
  const [descPago, setDescPago] = useState('');
  const [savingPago, setSavingPago] = useState(false);

  // States Fleet Management
  const [fleetDrivers, setFleetDrivers] = useState<any[]>([]);
  const [loadingFleet, setLoadingFleet] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [editChofer, setEditChofer] = useState<any | null>(null);
  const [activeTrips, setActiveTrips] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState<string | null>(null);
  const [historyPoints, setHistoryPoints] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [updatingFleet, setUpdatingFleet] = useState(false);

  const [titularNombre, setTitularNombre] = useState('');
  const [titularEmail, setTitularEmail] = useState('');
  const [titularTelefono, setTitularTelefono] = useState('');
  const [titularDni, setTitularDni] = useState('');
  const [titularDniError, setTitularDniError] = useState('');
  const [loadingTitular, setLoadingTitular] = useState(false);
  const [createdTitular, setCreatedTitular] = useState<{ id: string, nombre: string, email: string, password_temporal: string } | null>(null);
  const [titularError, setTitularError] = useState('');
  
  // States Clientes y Puntos
  const [clientesPuntos, setClientesPuntos] = useState<any[]>([]);
  const [loadingClientes, setLoadingClientes] = useState(false);
  const [editCliente, setEditCliente] = useState<any | null>(null);
  const [updatingCliente, setUpdatingCliente] = useState(false);

  const fetchPromos = async () => {
      if (orgId) {
          const { data } = await supabase.from('promociones').select('*').eq('organizacion_id', orgId).order('creado_en', { ascending: false });
          if (data) setPromociones(data);
      }
  };

  const fetchHistorialGeneral = async () => {
      if (!orgId) return;
      setLoadingHistorial(true);
      const { data } = await supabase
          .from('viajes')
          .select(`
             *,
             choferes ( vehiculo, tipo_pago, valor_pago, usuarios ( nombre ) )
          `)
          .eq('organizacion_id', orgId)
          .in('estado', ['FINALIZADO', 'CANCELADO'])
          .order('creado_en', { ascending: false })
          .limit(100);
      if (data) setHistorialGeneral(data);
      setLoadingHistorial(false);
  };

  const fetchChoferesFinanzas = async () => {
      if (!orgId) return;
      setLoadingFinanzas(true);
      const { data } = await supabase
          .from('choferes')
          .select(`
             id, 
             dni, 
             tipo_pago, 
             valor_pago, 
             saldo, 
             limite_deuda,
             usuarios ( nombre, email )
          `)
          .eq('organizacion_id', orgId)
          .order('saldo', { ascending: true });
      if (data) setChoferesFinanzas(data);
      setLoadingFinanzas(false);
  };

  const fetchFleetDrivers = async () => {
      if (!orgId) return;
      setLoadingFleet(true);
      const { data } = await supabase
          .from('choferes')
          .select(`
             *,
             usuarios ( nombre, email, telefono, activo )
          `)
          .eq('organizacion_id', orgId)
          .order('creado_en', { ascending: false });
      if (data) setFleetDrivers(data);
      setLoadingFleet(false);
  };

  const fetchActiveTrips = async () => {
    if (!orgId) return;
    const { data } = await supabase
        .from('viajes')
        .select('*')
        .eq('organizacion_id', orgId)
        .eq('estado', 'aceptado');
    if (data) setActiveTrips(data);
  };

  useEffect(() => {
    if (activeTab === 'promos' || (activeTab === 'clientes' && activeClientesSubTab === 'promos')) fetchPromos();
    if (activeTab === 'liquidaciones' || (activeTab === 'gestion_contable' && activeContableSubTab === 'liquidaciones')) fetchHistorialGeneral();
    if (activeTab === 'finanzas' || activeTab === 'gestion_pagos' || (activeTab === 'gestion_contable' && activeContableSubTab === 'gestion_pagos')) fetchChoferesFinanzas();
    if (activeTab === 'recursos' && activeRecursosSubTab === 'fleet') fetchFleetDrivers();
    if (activeTab === 'viajes') fetchActiveTrips();
    if (activeTab === 'clientes') fetchClientesPuntos();
    if (activeTab === 'bolsa') fetchBolsaAdmin();
  }, [activeTab, activeContableSubTab, activeClientesSubTab, activeRecursosSubTab, orgId]);

  const fetchBolsaAdmin = async () => {
      // Opcional: podrías disparar un refresco forzado aquí si el componente no lo hace solo
  };

  const fetchClientesPuntos = async () => {
    if (!orgId) return;
    setLoadingClientes(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/admin/clientes/puntos`, {
        headers: { "Authorization": `Bearer ${localStorage.getItem('sb-access-token')}` }
      });
      if(resp.ok) {
        const d = await resp.json();
        setClientesPuntos(d);
      }
    } catch (e) {
      console.error("Error cargando clientes:", e);
    } finally {
      setLoadingClientes(false);
    }
  };

  const handleUpdatePuntos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCliente) return;
    setUpdatingCliente(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/admin/cliente/${editCliente.id}/puntos`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem('sb-access-token')}` 
        },
        body: JSON.stringify({
          puntos: Number(editCliente.puntos_actuales),
          viajes_gratis: Number(editCliente.viajes_gratis)
        })
      });
      if(resp.ok) {
        setEditCliente(null);
        fetchClientesPuntos();
        alert("Puntos actualizados correctamente.");
      } else {
        alert("Error al actualizar puntos.");
      }
    } catch (e) {
      alert("Error de red.");
    } finally {
      setUpdatingCliente(false);
    }
  };

  const fetchHistory = async (choferId: string) => {
      setLoadingHistory(true);
      const oneHourAgo = new Date(Date.now() - 3600000).toISOString();
      const { data } = await supabase
          .from('ubicaciones_logs')
          .select('*')
          .eq('chofer_id', choferId)
          .gte('creado_en', oneHourAgo)
          .order('creado_en', { ascending: true });
      
      if (data) {
          setHistoryPoints(data.map(p => [p.lat, p.lng]));
      }
      setLoadingHistory(false);
  };

  useEffect(() => {
    if (orgId && !channelRef.current) {
      channelRef.current = supabase.channel(`tracking:${orgId}`);
      channelRef.current
        .on("presence", { event: "sync" }, () => {
          const newState = channelRef.current.presenceState();
          const flatDrivers: any[] = [];
          for (const key in newState) {
              const presences = newState[key];
              presences.forEach((presence: any) => flatDrivers.push(presence));
          }
          setOnlineDrivers(flatDrivers);
        })
        .on("broadcast", { event: "sos" }, (payload: any) => {
            setSosAlert(payload.payload);
            try {
                const audio = new Audio("https://actions.google.com/sounds/v1/alarms/spaceship_alarm.ogg");
                audio.play().catch(() => {});
            } catch (err) {}
        })
        .subscribe();
    }
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [orgId]);

  // Realtime listener para cambios en tabla choferes (Fleet Management)
  useEffect(() => {
    const isFleetActive = activeTab === 'recursos' && activeRecursosSubTab === 'fleet';
    if (!orgId || (!isFleetActive && activeFleetSubTab !== 'gestion')) return;
    
    const subscription = supabase
      .channel(`public:choferes:${orgId}`)
      .on(
        'postgres_changes',
        { 
          event: '*', 
          schema: 'public', 
          table: 'choferes',
          filter: `organizacion_id=eq.${orgId}`
        },
        (payload) => {
          // Re-fetch choferes cuando hay cambios
          fetchFleetDrivers();
        }
      )
      .subscribe();

    return () => { subscription.unsubscribe(); };
  }, [activeTab, orgId, activeRecursosSubTab, activeFleetSubTab]);

  const handleAltaChofer = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true); setErrorMsg(''); setCreatedChofer(null);
      try {
          const res = await createChofer({ 
              nombre, email, telefono, dni, direccion,
              tiene_vehiculo: tieneVehiculo,
              vehiculo: tieneVehiculo ? vehiculo : undefined, 
              patente: tieneVehiculo ? patente : undefined, 
              licencia_numero: licenciaNumero,
              licencia_categoria: licenciaCategoria,
              licencia_vencimiento: licenciaVencimiento,
              documentos: [],
              tipo_pago: tipoPago, 
              valor_pago: Number(valorPago),
              organizacion_id: orgId
          });
          setCreatedChofer(res);
          setNombre(''); setEmail(''); setTelefono(''); setDni(''); setDireccion('');
          setVehiculo(''); setPatente(''); setTieneVehiculo(true);
          setLicenciaNumero(''); setLicenciaCategoria('B'); setLicenciaVencimiento('');
          setTipoPago('comision'); setValorPago(20);
      } catch (err: any) {
          setErrorMsg(err.response?.data?.detail || "Error creando chofer.");
      } finally { setLoading(false); }
  };

  const handleAltaPromocion = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoadingPromo(true); setPromoError('');
      try {
          const { error } = await supabase.from('promociones').insert({
              organizacion_id: orgId, 
              titulo: promoTitulo, 
              descripcion: promoDesc, 
              puntos_requeridos: promoPuntos,
              tipo_descuento: promoTipoDescuento,
              valor_descuento: promoValorDescuento,
              activa: true
          });
          if (error) setPromoError(error.message);
          else { 
            setPromoTitulo(''); setPromoDesc(''); setPromoPuntos(0); setPromoValorDescuento(0); fetchPromos(); 
          }
      } catch (err: any) { setPromoError("Error de red."); }
      finally { setLoadingPromo(false); }
  };

  const handleRegistrarPago = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedChofer || montoPago <= 0) return;
      setSavingPago(true);
      try {
          await registrarPagoChofer(selectedChofer.id, {
              monto: montoPago, tipo: tipoMovimiento, descripcion: descPago || `Registro de ${tipoMovimiento}`
          });
          alert("¡Pago registrado con éxito!");
          setMontoPago(0); setDescPago(''); setSelectedChofer(null);
          fetchChoferesFinanzas();
      } catch (err: any) {
          alert("Error: " + (err.response?.data?.detail || err.message));
      } finally { setSavingPago(false); }
  };

  const handleUpdateChofer = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editChofer) return;
      setUpdatingFleet(true);
      try {
          await updateChofer(editChofer.id, {
              nombre: editChofer.usuarios?.nombre,
              email: editChofer.usuarios?.email,
              telefono: editChofer.usuarios?.telefono,
              vehiculo: editChofer.vehiculo,
              patente: editChofer.patente,
              dni: editChofer.dni,
              tipo_pago: editChofer.tipo_pago,
              valor_pago: editChofer.valor_pago,
              activo: editChofer.usuarios?.activo
          });
          setEditChofer(null);
          fetchFleetDrivers();
          alert("Chofer actualizado exitosamente.");
      } catch (err: any) {
          alert("Error actualizando: " + (err.response?.data?.detail || err.message));
      } finally { setUpdatingFleet(false); }
  };

  const handleDeleteChofer = async (id: string) => {
      setUpdatingFleet(true);
      try {
          await deleteChofer(id);
          setShowDeleteConfirm(null);
          fetchFleetDrivers();
          alert("Chofer eliminado correctamente.");
      } catch (err: any) {
          alert("Error eliminando: " + (err.response?.data?.detail || err.message));
      } finally { setUpdatingFleet(false); }
  };

  return (
    <div className="glass-panel p-4 sm:p-6 md:p-8 rounded-2xl md:rounded-[2rem] shadow-2xl animate-in fade-in zoom-in-95 duration-500 w-full relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <h1 className="text-3xl font-black text-white tracking-tight">
          Panel de Administración <span className="text-[#0D6EFD] font-light">| UBI</span>
        </h1>
        <button 
          onClick={() => setShowCargaManual(true)} 
          className="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all active:scale-95"
        >
          <Navigation size={18} />
          Despacho Manual
        </button>
      </div>
      
      {showCargaManual && <CargaManualModal onClose={() => setShowCargaManual(false)} />}

      {/* ── Tabs de navegación ─────────────────────────────────── */}
      <div
        className={`flex flex-nowrap gap-1.5 sm:gap-2 mb-6 border-b border-white/10 pb-3 overflow-x-auto overflow-y-hidden scroll-smooth w-full ${
          Capacitor.isNativePlatform() ? 'scrollbar-hide' : 'web-admin-scrollbar'
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {[
          { id: 'recursos',     icon: Users,         label: 'Recursos' },
          { id: 'viajes',       icon: MapIcon,       label: 'Rastreo en Vivo', badge: onlineDrivers.length },
          { id: 'reservas',     icon: Calendar,      label: 'Reservas' },
          { id: 'gestion_contable', icon: Wallet,    label: 'Gestión Contable' },
          { id: 'clientes',     icon: Gift,          label: 'Clientes' },
          { id: 'calificaciones', icon: Star,          label: 'Calificaciones' },
          { id: 'empresas',     icon: Building,      label: 'Empresas' },
          { id: 'comercios',    icon: Store,         label: 'Comercios Adheridos' },
          { id: 'turismo',      icon: Compass,       label: 'Turismo' },
          { id: 'bolsa',        icon: Briefcase,     label: 'Bolsa' },
          { id: 'padron',       icon: ClipboardList, label: 'Padrón General' },
          { id: 'perfil',       icon: Lock,          label: 'Mi Perfil' },
        ].map(({ id, icon: Icon, label, badge }) => (
          <button
            key={id}
            onClick={() => {
              if (id === 'gestion_contable') { setActiveTab('gestion_contable'); setActiveContableSubTab('tarifas'); }
              else if (id === 'clientes') { setActiveTab('clientes'); setActiveClientesSubTab('gestion'); }
              else if (id === 'recursos') { setActiveTab('recursos'); setActiveRecursosSubTab('choferes'); }
              else setActiveTab(id);
            }}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
              activeTab === id
                ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]'
                : 'bg-transparent text-zinc-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Icon size={15} className="shrink-0" />
            <span>{label}</span>
            {badge != null && badge > 0 && (
              <span className="bg-[#00D4FF] text-[#030712] px-1.5 py-0.5 rounded-full text-[10px] font-black animate-pulse ml-0.5">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── SubTabs de Recursos ─────────────────────────────────── */}
      {activeTab === 'recursos' && (
        <div className="overflow-x-auto pb-1 mb-6 animate-in fade-in duration-300">
          <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 w-max min-w-full sm:w-fit">
            <button 
              onClick={() => setActiveRecursosSubTab("choferes")}
              className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeRecursosSubTab === 'choferes' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              <Car size={16} /> Choferes
            </button>
            <button 
              onClick={() => setActiveRecursosSubTab("titulares")}
              className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeRecursosSubTab === 'titulares' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              <Users size={16} /> Titulares
            </button>
            <button 
              onClick={() => setActiveRecursosSubTab("fleet")}
              className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeRecursosSubTab === 'fleet' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              <Truck size={16} /> Flota
            </button>
          </div>
        </div>
      )}

      {/* ── Contenido del tab activo ───────────────────────────── */}
      <div className="bg-black/20 p-4 sm:p-6 md:p-8 rounded-xl md:rounded-[2rem] border border-white/5 overflow-x-hidden">
        
        {activeTab === "gestion_contable" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 flex flex-col w-full">
            <div className="overflow-x-auto pb-1 mb-6">
              <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 w-max min-w-full sm:w-fit">
                <button 
                  onClick={() => setActiveContableSubTab("tarifas")}
                  className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeContableSubTab === 'tarifas' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  <Zap size={16} /> Tarifario IA
                </button>
                <button 
                  onClick={() => setActiveContableSubTab("gestion_pagos")}
                  className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeContableSubTab === 'gestion_pagos' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  <Wallet size={16} /> Pagos
                </button>
                <button 
                  onClick={() => setActiveContableSubTab("liquidaciones")}
                  className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeContableSubTab === 'liquidaciones' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  <History size={16} /> Historial
                </button>
              </div>
            </div>

            <div className={activeContableSubTab === "tarifas" ? "block animate-in fade-in duration-300" : "hidden"}>
              <TariffManager />
            </div>

            <div className={activeContableSubTab === "gestion_pagos" ? "block animate-in fade-in duration-300 w-full" : "hidden"}>
              <div className="overflow-x-auto pb-1">
                <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 w-max min-w-full sm:w-fit mb-6">
                    <button 
                        onClick={() => setActiveSubTab("validacion")}
                        className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeSubTab === 'validacion' ? 'bg-blue-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                    >
                        📄 Validación de Pagos
                    </button>
                    <button 
                        onClick={() => setActiveSubTab("caja")}
                        className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeSubTab === 'caja' ? 'bg-blue-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                    >
                        💰 Caja de Choferes
                    </button>
                </div>
              </div>
              {activeSubTab === "caja" ? <RecaudacionAdmin /> : <PagosManualesAdmin />}
            </div>

            <div className={activeContableSubTab === "liquidaciones" ? "block animate-in fade-in duration-300 w-full" : "hidden"}>
               <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  <div className="bg-blue-950/20 border-2 border-blue-900/50 p-4 sm:p-6 rounded-2xl">
                     <p className="text-xs text-blue-500 font-bold mb-1">RECAUDACIÓN TOTAL</p>
                     <h3 className="text-2xl sm:text-3xl font-black text-blue-400 break-all">${historialGeneral.filter(v => v.estado === 'FINALIZADO').reduce((acc, v) => acc + Number(v.precio || 0), 0).toFixed(0)}</h3>
                  </div>
                  <div className="bg-zinc-900 border border-zinc-800 p-4 sm:p-6 rounded-2xl"><p className="text-xs text-zinc-500 font-bold mb-1">VIAJES COMPLETADOS</p><h3 className="text-2xl font-black text-green-400">{historialGeneral.filter(v=>v.estado==='FINALIZADO').length}</h3></div>
                  <div className="bg-zinc-900 border border-zinc-800 p-4 sm:p-6 rounded-2xl"><p className="text-xs text-zinc-500 font-bold mb-1">COMISIONES ESTIMADAS</p><h3 className="text-2xl font-black text-emerald-400 break-all">${historialGeneral.filter(v => v.estado === 'FINALIZADO' && v.choferes?.tipo_pago === 'comision').reduce((acc, v) => acc + (Number(v.precio || 0) * (Number(v.choferes?.valor_pago || 0) / 100)), 0).toFixed(0)}</h3></div>
               </div>
               <div className="overflow-x-auto rounded-2xl bg-zinc-900/50 border border-zinc-800">
                  <table className="w-full text-left text-sm text-zinc-300" style={{ minWidth: '480px' }}><thead className="bg-zinc-900 text-xs font-bold border-b border-zinc-800"><tr><th className="px-4 sm:px-6 py-4">Fecha</th><th className="px-4 sm:px-6 py-4">Chofer</th><th className="px-4 sm:px-6 py-4">Estado</th><th className="px-4 sm:px-6 py-4 text-right">Monto</th></tr></thead>
                  <tbody>{historialGeneral.map(v => (
                      <tr key={v.id} className="border-b border-zinc-800/50">
                          <td className="px-6 py-4">{new Date(v.creado_en).toLocaleDateString()}</td>
                          <td className="px-6 py-4">{v.choferes?.usuarios?.nombre}</td>
                          <td className="px-6 py-4">{v.estado}</td>
                          <td className="px-6 py-4 text-right font-bold">${v.precio}</td>
                      </tr>
                  ))}</tbody></table>
               </div>
            </div>
          </div>
        )}
        {activeTab === "reservas" && <ReservationTable />}
        {activeTab === "empresas" && <EmpresasAdmin />}
        {activeTab === "comercios" && <ComerciosAdmin />}
        {activeTab === "turismo" && <TurismoAdminTab />}
        {activeTab === "bolsa" && <BolsaAdminTab />}
        {activeTab === "padron" && <PadronGeneralAdmin />}
        {activeTab === "calificaciones" && <CalificacionesAdmin />}
        {activeTab === "perfil" && <MiPerfilAdmin />}
        
        {activeTab === "recursos" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 flex flex-col w-full">

            {/* ── SUBPESTAÑA: CHOFERES ── */}
            <div className={activeRecursosSubTab === "choferes" ? "block" : "hidden"}>
              <div className="overflow-x-auto pb-1">
                <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 w-max min-w-full sm:w-fit mb-6">
                     <button 
                         onClick={() => setActiveSubTabChoferes("pendientes")}
                         className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeSubTabChoferes === 'pendientes' ? 'bg-blue-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                     >
                         📋 Solicitudes Pendientes
                     </button>
                     <button 
                         onClick={() => setActiveSubTabChoferes("alta")}
                         className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeSubTabChoferes === 'alta' ? 'bg-blue-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                     >
                         ⚙️ Alta Especializada
                     </button>
                </div>
              </div>

               {activeSubTabChoferes === "pendientes" ? (
                   <SolicitudesChoferesAdmin />
               ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                    <div>
                      <h2 className="text-2xl font-black mb-2 text-white">Alta Especializada</h2>
                      <p className="text-zinc-400 mb-6 text-sm">Crea la cuenta del chofer internamente y de forma directa sin pasar por revisión.</p>
                      {errorMsg && <div className="mb-4 bg-red-500/10 border border-red-500/30 text-red-500 px-4 py-3 rounded-lg text-sm">{errorMsg}</div>}
                      <form onSubmit={handleAltaChofer} className="flex flex-col gap-4">
                          <div className="form-grid">
                             <input type="text" required value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Nombre Completo" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                             <input type="tel" required value={telefono} onChange={e=>setTelefono(e.target.value)} placeholder="Teléfono" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                          </div>
                          <div className="form-grid">
                             <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Correo Electrónico" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                             <input type="text" required value={dni} onChange={e=>setDni(e.target.value)} placeholder="Número de DNI" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                          </div>
                          <input type="text" required value={direccion} onChange={e=>setDireccion(e.target.value)} placeholder="Dirección Física" className="w-full bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                          
                          <div className="border-t border-zinc-800 pt-4 mt-2">
                             <p className="text-sm font-semibold text-zinc-300 mb-3">Información de Vehículo</p>
                             <div className="flex items-center gap-3 mb-4">
                                <input type="checkbox" checked={tieneVehiculo} onChange={e=>setTieneVehiculo(e.target.checked)} className="w-5 h-5 accent-blue-500 rounded cursor-pointer" />
                                <label className="text-sm text-zinc-300">Tiene vehículo propio</label>
                             </div>
                             {tieneVehiculo && (
                                <div className="form-grid">
                                   <input type="text" value={vehiculo} onChange={e=>setVehiculo(e.target.value)} placeholder="Vehículo (Marca/Modelo)" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                                   <input type="text" value={patente} onChange={e=>setPatente(e.target.value)} placeholder="Patente" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none uppercase" />
                                </div>
                             )}
                          </div>

                          <div className="border-t border-zinc-800 pt-4 mt-2">
                             <p className="text-sm font-semibold text-zinc-300 mb-3">Licencia de Conducir</p>
                             <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <input type="text" value={licenciaNumero} onChange={e=>setLicenciaNumero(e.target.value)} placeholder="Número de Licencia" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                                <select value={licenciaCategoria} onChange={e => setLicenciaCategoria(e.target.value)} className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white text-sm outline-none">
                                   <option value="B">B (Particular)</option>
                                   <option value="D1">D1 (Profesional)</option>
                                   <option value="D2">D2 (Pasajeros)</option>
                                   <option value="D">D (Otra)</option>
                                </select>
                                <input type="date" value={licenciaVencimiento} onChange={e=>setLicenciaVencimiento(e.target.value)} className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none" />
                             </div>
                          </div>

                          <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-xl">
                              <div className="form-grid">
                                  <select value={tipoPago} onChange={e => setTipoPago(e.target.value)} className="bg-zinc-950 border border-zinc-800 px-3 py-2.5 rounded-lg text-white text-sm outline-none">
                                      <option value="comision">Por Comisión (%)</option>
                                      <option value="base">Base Fija Semanal ($)</option>
                                  </select>
                                  <input type="number" required value={valorPago} onChange={e => setValorPago(Number(e.target.value))} className="bg-zinc-950 border border-zinc-800 px-3 py-2.5 rounded-lg text-white text-sm outline-none" />
                              </div>
                          </div>
                          <button type="submit" disabled={loading} className="w-full bg-white text-black font-bold py-3.5 rounded-xl transition-colors disabled:opacity-50">
                              {loading ? "Procesando..." : "Crear Conductor Aprobado"}
                          </button>
                      </form>
                    </div>
                    <div className="flex flex-col items-center justify-center p-6 border-l border-zinc-800">
                       {createdChofer ? (
                           <div className="w-full bg-green-950/30 border border-green-500/40 p-6 rounded-2xl">
                               <h3 className="text-xl font-bold text-green-400 mb-4 flex items-center gap-2"><CheckCircle2/> Alta Exitosa</h3>
                               <div className="bg-black/50 p-4 rounded-xl border border-zinc-700 font-mono">
                                   <p className="text-xs text-zinc-500 uppercase mb-1">USUARIO</p>
                                   <p className="text-blue-300 mb-3">{createdChofer.email}</p>
                                   <p className="text-xs text-zinc-500 uppercase mb-1">CONTRASEÑA INICIAL</p>
                                   <p className="text-green-300 text-lg">UBI2026!</p>
                               </div>
                           </div>
                       ) : <p className="text-zinc-600 text-center">Toda alta realizada en esta pestaña se aprueba directamente.</p>}
                    </div>
                  </div>
               )}
            </div>

            {/* ── SUBPESTAÑA: FLOTA ── */}
            <div className={activeRecursosSubTab === "fleet" ? "block" : "hidden"}>
              <div className="overflow-x-auto pb-1">
                <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 w-max min-w-full sm:w-fit mb-6">
                <button 
                  onClick={() => setActiveFleetSubTab("control")}
                  className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeFleetSubTab === 'control' ? 'bg-blue-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  👥 Control de Unidades
                </button>
                <button 
                  onClick={() => setActiveFleetSubTab("gestion")}
                  className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeFleetSubTab === 'gestion' ? 'bg-blue-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  🚗 Gestión de Vehículos
                </button>
                </div>
              </div>

              {activeFleetSubTab === "control" && (
              <div>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                 <div>
                    <h2 className="text-2xl font-black text-white flex items-center gap-2">Control de Unidades</h2>
                    <p className="text-zinc-500 text-sm">Gestiona los perfiles y vehículos de tu flota activa.</p>
                 </div>
                 <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                    <input 
                      type="text" 
                      placeholder="Buscar por nombre o patente..." 
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                 </div>
              </div>

              {loadingFleet ? <div className="flex justify-center p-12"><Loader2 className="animate-spin text-blue-500" size={32}/></div> : (
                 <div className="overflow-x-auto rounded-2xl bg-zinc-900/50 border border-zinc-800 shadow-xl">
                    <table className="w-full text-left text-sm" style={{ minWidth: '600px' }}>
                       <thead className="bg-zinc-900 text-zinc-500 font-bold uppercase text-[10px] tracking-wider border-b border-zinc-800">
                          <tr>
                             <th className="px-6 py-4">Conductor</th>
                             <th className="px-6 py-4">Vehículo</th>
                             <th className="px-6 py-4">Pago</th>
                             <th className="px-6 py-4">Saldo</th>
                             <th className="px-6 py-4 text-center">Acciones</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-zinc-800/50">
                          {fleetDrivers.filter(f => 
                             (f.usuarios?.nombre || "").toLowerCase().includes(searchTerm.toLowerCase()) || 
                             (f.patente || "").toLowerCase().includes(searchTerm.toLowerCase())
                          ).map(fd => (
                             <tr key={fd.id} className="hover:bg-zinc-800/30 transition-colors group">
                                <td className="px-6 py-4">
                                   <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-300">
                                         {(fd.usuarios?.nombre || "?").substring(0,1)}
                                      </div>
                                      <div>
                                         <p className="font-bold text-white leading-none mb-1">{fd.usuarios?.nombre}</p>
                                         <p className="text-[10px] text-zinc-500 uppercase">{fd.dni || 'S/DNI'}</p>
                                      </div>
                                   </div>
                                </td>
                                <td className="px-6 py-4">
                                   <p className="text-zinc-300 font-medium">{fd.vehiculo}</p>
                                   <p className="text-[10px] text-zinc-500 font-mono bg-zinc-950 w-max px-1.5 py-0.5 rounded border border-zinc-800 mt-1 uppercase tracking-tighter">{fd.patente}</p>
                                </td>
                                <td className="px-6 py-4">
                                   <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${fd.tipo_pago === 'base' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
                                      {fd.tipo_pago === 'base' ? 'Semanal' : 'Comisión %'}
                                   </span>
                                </td>
                                <td className="px-6 py-4 font-mono font-bold">
                                   <span className={(fd.saldo || 0) < (fd.limite_deuda || -2000) ? 'text-red-500' : (fd.saldo || 0) < 0 ? 'text-orange-400' : 'text-emerald-500'}>
                                      ${(fd.saldo || 0).toFixed(0)}
                                   </span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                   <div className="flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <button onClick={() => setEditChofer(fd)} className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-700 rounded-lg transition-colors" title="Editar">
                                         <Edit3 size={16} />
                                      </button>
                                      <button onClick={() => setShowDeleteConfirm(fd.id)} className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors" title="Eliminar">
                                         <Trash2 size={16} />
                                      </button>
                                   </div>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              )}

              {/* Modal Edición (Aesthetic Glassmorphism) */}
              {editChofer && (
                 <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="modal bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-2xl w-full shadow-2xl relative">
                       <button onClick={() => setEditChofer(null)} className="absolute right-6 top-6 text-zinc-500 hover:text-white">✕</button>
                       <h3 className="text-xl text-white font-black mb-1">Editar Conductor</h3>
                       <p className="text-zinc-500 text-sm mb-6">Actualiza el perfil y los datos del automóvil.</p>
                       
                       <form onSubmit={handleUpdateChofer} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-4">
                             <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2">Información Personal</h4>
                             <div>
                                <label className="text-[10px] text-zinc-500 mb-1 block uppercase">Nombre Completo</label>
                                <input required value={editChofer.usuarios?.nombre || ""} onChange={e=>setEditChofer({...editChofer, usuarios:{...(editChofer.usuarios || {}), nombre:e.target.value}})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:ring-1 focus:ring-blue-500" />
                             </div>
                             <div>
                                <label className="text-[10px] text-zinc-500 mb-1 block uppercase">Correo Electrónico</label>
                                <input required type="email" value={editChofer.usuarios?.email || ""} onChange={e=>setEditChofer({...editChofer, usuarios:{...(editChofer.usuarios || {}), email:e.target.value}})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:ring-1 focus:ring-blue-500" />
                             </div>
                             <div>
                                <label className="text-[10px] text-zinc-500 mb-1 block uppercase">Teléfono de Contacto</label>
                                <input required value={editChofer.usuarios?.telefono || ""} onChange={e=>setEditChofer({...editChofer, usuarios:{...(editChofer.usuarios || {}), telefono:e.target.value}})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:ring-1 focus:ring-blue-500" />
                             </div>
                             <div>
                                <label className="text-[10px] text-zinc-500 mb-1 block uppercase">DNI</label>
                                <input required value={editChofer.dni || ""} onChange={e=>setEditChofer({...editChofer, dni:e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:ring-1 focus:ring-blue-500" />
                             </div>
                          </div>

                          <div className="space-y-4">
                             <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-2">Datos de la Unidad y Pago</h4>
                             <div>
                                <label className="text-[10px] text-zinc-500 mb-1 block uppercase">Vehículo / Modelo</label>
                                <input required value={editChofer.vehiculo || ""} onChange={e=>setEditChofer({...editChofer, vehiculo:e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:ring-1 focus:ring-blue-500" />
                             </div>
                             <div>
                                <label className="text-[10px] text-zinc-500 mb-1 block uppercase">Patente / Placa</label>
                                <input required value={editChofer.patente || ""} onChange={e=>setEditChofer({...editChofer, patente:e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none focus:ring-1 focus:ring-blue-500 uppercase" />
                             </div>
                             <div className="grid grid-cols-2 gap-3">
                                <div>
                                   <label className="text-[10px] text-zinc-500 mb-1 block uppercase">Tipo Pago</label>
                                   <select value={editChofer.tipo_pago || "comision"} onChange={e=>setEditChofer({...editChofer, tipo_pago:e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none">
                                      <option value="comision">Comisión</option>
                                      <option value="base">Semanal</option>
                                   </select>
                                </div>
                                <div>
                                   <label className="text-[10px] text-zinc-500 mb-1 block uppercase">Valor</label>
                                   <input type="number" value={editChofer.valor_pago ?? 0} onChange={e=>setEditChofer({...editChofer, valor_pago:Number(e.target.value)})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm outline-none" />
                                </div>
                             </div>
                          </div>

                          <div className="md:col-span-2 flex gap-3 mt-4 pt-6 border-t border-zinc-800">
                             <button type="button" onClick={() => setEditChofer(null)} className="flex-1 bg-zinc-800 text-zinc-400 py-3 rounded-xl font-bold hover:bg-zinc-700 transition-colors">Cancelar</button>
                             <button type="submit" disabled={updatingFleet} className="flex-[2] bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-500 transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50">
                                {updatingFleet ? <Loader2 className="animate-spin mx-auto"/> : "Guardar Cambios"}
                             </button>
                          </div>
                       </form>
                    </div>
                 </div>
              )}

              {/* Modal Confirmación Eliminación */}
              {showDeleteConfirm && (
                 <div className="fixed inset-0 z-[1000] bg-black/80 flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200">
                    <div className="modal bg-zinc-900 border border-red-900/50 rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl">
                       <AlertTriangle size={48} className="text-red-500 mx-auto mb-4 animate-bounce" />
                       <h3 className="text-xl text-white font-black mb-2">¿Confirmar Baja?</h3>
                       <p className="text-zinc-500 text-sm mb-6">Esta acción es irreversible. Se eliminará el perfil del chofer y su acceso a la plataforma.</p>
                       <div className="flex flex-col gap-3">
                          <button disabled={updatingFleet} onClick={() => handleDeleteChofer(showDeleteConfirm)} className="bg-red-600 text-white py-3 rounded-xl font-bold hover:bg-red-500 transition-colors">
                             {updatingFleet ? <Loader2 className="animate-spin mx-auto"/> : "Eliminar Definitivamente"}
                          </button>
                          <button onClick={() => setShowDeleteConfirm(null)} className="text-zinc-500 text-sm hover:text-white transition-colors">Mantener Conductor</button>
                       </div>
                    </div>
                 </div>
              )}
              </div>
              )}

              {/* SUBTAB: Gestión de Vehículos */}
              {activeFleetSubTab === "gestion" && (
                <FlotaAdminTab />
              )}
            </div>

            {/* ── SUBPESTAÑA: TITULARES ── */}
            <div className={activeRecursosSubTab === "titulares" ? "block" : "hidden"}>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div>
                  <h2 className="text-2xl font-black mb-1 text-white">Alta de Titular</h2>
                  <p className="text-zinc-400 mb-6 text-sm">Registra al dueño de un vehículo. El sistema le generará una contraseña temporal y le enviará un WhatsApp de invitación.</p>
                  {titularError && <div className="mb-4 bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl text-sm flex items-start gap-2">
                    <span className="mt-0.5 text-red-500">&#9888;</span>
                    <span>{titularError}</span>
                  </div>}
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    const dniTrimmed = titularDni.trim();
                    if (!dniTrimmed || !/^\d+$/.test(dniTrimmed)) { setTitularDniError('El DNI debe contener solo números.'); return; }
                    setTitularDniError('');
                    setLoadingTitular(true); setTitularError(''); setCreatedTitular(null);
                    try {
                      const token = localStorage.getItem('sb-access-token') || sessionStorage.getItem('sb-access-token');
                      const resp = await fetch(`${API_BASE_URL}/admin/create-titular`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ nombre: titularNombre, email: titularEmail, telefono: titularTelefono, dni: dniTrimmed })
                      });
                      const data = await resp.json();
                      if (!resp.ok) {
                        const raw = data.detail || '';
                        if (raw.includes('correo') || raw.includes('email') || resp.status === 409) {
                          setTitularError(raw.includes('correo') || raw.includes('email') ? raw : 'Ya existe un usuario registrado con ese correo electrónico.');
                        } else if (raw.includes('DNI') || raw.includes('dni')) {
                          setTitularError(raw);
                        } else if (resp.status === 422) {
                          setTitularError('Verificá los datos ingresados. El DNI debe ser numérico.');
                        } else {
                          setTitularError('No se pudo registrar el titular. Intentá nuevamente.');
                        }
                        return;
                      }
                      setCreatedTitular(data);
                      setTitularNombre(''); setTitularEmail(''); setTitularTelefono(''); setTitularDni('');
                    } catch (err: any) {
                      setTitularError('Error de conexión. Verificá tu red e intentá nuevamente.');
                    } finally {
                      setLoadingTitular(false);
                    }
                  }} className="flex flex-col gap-4">
                    <input type="text" required value={titularNombre} onChange={e => setTitularNombre(e.target.value)} placeholder="Nombre Completo" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none focus:ring-1 focus:ring-orange-500" />
                    <input type="email" required value={titularEmail} onChange={e => setTitularEmail(e.target.value)} placeholder="Correo Electrónico" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none focus:ring-1 focus:ring-orange-500" />
                    <div className="flex flex-col gap-1">
                      <input
                        type="text" inputMode="numeric" pattern="[0-9]*" required
                        value={titularDni}
                        onChange={e => { const val = e.target.value.replace(/\D/g, ''); setTitularDni(val); if (titularDniError && val && /^\d+$/.test(val)) setTitularDniError(''); }}
                        placeholder="DNI (solo números)"
                        className={`bg-zinc-900 border px-4 py-3 rounded-xl text-white outline-none focus:ring-1 ${titularDniError ? 'border-red-500/60 focus:ring-red-500' : 'border-zinc-800 focus:ring-orange-500'}`}
                      />
                      {titularDniError && <p className="text-xs text-red-400 px-1">{titularDniError}</p>}
                    </div>
                    <input type="tel" required value={titularTelefono} onChange={e => setTitularTelefono(e.target.value)} placeholder="Teléfono (con código de país, ej: 549...)" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white outline-none focus:ring-1 focus:ring-orange-500" />
                    <div className="bg-zinc-900/50 border border-orange-900/30 p-4 rounded-xl text-sm text-orange-300/80">
                      <p className="font-bold mb-1">ℹ️ Información de Acceso</p>
                      <p>El titular recibirá un WhatsApp con sus credenciales. Deberá iniciar sesión y luego puede cambiar su contraseña desde el perfil.</p>
                    </div>
                    <button type="submit" disabled={loadingTitular} className="w-full bg-orange-600 hover:bg-orange-500 text-white font-bold py-3.5 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                      {loadingTitular ? <Loader2 className="animate-spin" size={20} /> : "🚗 Crear Titular"}
                    </button>
                  </form>
                </div>
                <div className="flex flex-col items-center justify-center p-6 border-l border-zinc-800">
                  {createdTitular ? (
                    <div className="w-full bg-orange-950/20 border border-orange-500/30 p-6 rounded-2xl">
                      <h3 className="text-xl font-bold text-orange-400 mb-4 flex items-center gap-2"><CheckCircle2 />Titular Creado Exitosamente</h3>
                      <p className="text-zinc-400 text-sm mb-4">El titular ya puede ingresar a la plataforma y gestionar su flota. Las credenciales fueron enviadas por WhatsApp.</p>
                      <div className="bg-black/50 p-4 rounded-xl border border-zinc-700 font-mono space-y-3">
                        <div><p className="text-xs text-zinc-500 uppercase mb-1">Nombre</p><p className="text-white font-bold">{createdTitular.nombre}</p></div>
                        <div><p className="text-xs text-zinc-500 uppercase mb-1">Usuario / Email</p><p className="text-orange-300">{createdTitular.email}</p></div>
                        <div><p className="text-xs text-zinc-500 uppercase mb-1">Contraseña Inicial</p><p className="text-green-300 text-lg tracking-widest">UBI2026!</p></div>
                      </div>
                      <button onClick={() => setCreatedTitular(null)} className="mt-4 w-full text-sm text-zinc-500 hover:text-white transition-colors">Crear otro titular →</button>
                    </div>
                  ) : (
                    <div className="text-center text-zinc-600 space-y-3">
                      <Car size={48} className="mx-auto opacity-20" />
                      <p className="text-sm">Al crear un titular, el sistema generará credenciales automáticas y lo notificará por WhatsApp.</p>
                      <p className="text-xs text-zinc-700">El titular luego podrá ver su flota, asignar choferes y publicar en la Bolsa de Empleos.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>
        )}

        {activeTab === "viajes" && (
          <div className="h-[600px] border border-zinc-700/50 rounded-2xl overflow-hidden relative animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div className="absolute top-4 right-4 z-[1000] bg-zinc-900/90 p-3 rounded-xl border border-zinc-700 backdrop-blur-sm shadow-xl text-xs flex flex-col gap-2">
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div><span className="text-zinc-300">Libre</span></div>
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.5)]"></div><span className="text-zinc-300">En Viaje</span></div>
                  <div className="flex items-center gap-2"><div className="w-8 h-[2px] bg-blue-500"></div><span className="text-zinc-300">Ruta Activa</span></div>
              </div>
              <MapContainer center={[-27.45, -58.98]} zoom={13} className="h-full w-full bg-zinc-800">
                 <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                 {activeTrips.map((trip) => (
                    trip.lat_origen && trip.lat_destino && (
                        <Polyline key={trip.id} positions={[[trip.lat_origen, trip.lng_origen], [trip.lat_destino, trip.lng_destino]]} color="#3b82f6" weight={3} opacity={0.6} dashArray="10, 10" />
                    )
                 ))}
                 {showHistory && historyPoints.length > 0 && (
                     <Polyline positions={historyPoints} color="#94a3b8" weight={2} dashArray="5, 5" opacity={0.5} />
                 )}
                 {onlineDrivers.map((driver, idx) => {
                    const isBusy = driver.status === 'busy';
                    const icon = L.divIcon({
                        className: 'custom-div-icon',
                        html: `<div style="background-color: ${isBusy ? '#f97316' : '#10b981'}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.5);"></div>`,
                        iconSize: [14, 14], iconAnchor: [7, 7]
                    });
                    return (
                        <Marker key={idx} position={[driver.lat, driver.lng]} icon={icon}>
                           <Popup>
                              <div className="p-1 min-w-[120px]">
                                  <p className="font-bold text-zinc-900 mb-0.5">{driver.nombre}</p>
                                  <p className="text-[10px] text-zinc-500 uppercase font-black mb-2">{isBusy ? 'En Servicio' : 'Disponible'}</p>
                                  <button onClick={() => { if (showHistory === driver.chofer_id) { setShowHistory(null); setHistoryPoints([]); } else { setShowHistory(driver.chofer_id); fetchHistory(driver.chofer_id); } }} className="w-full py-1.5 px-3 bg-zinc-900 text-white rounded-lg text-[10px] font-bold hover:bg-black transition-colors shadow-lg active:scale-95">
                                      {showHistory === driver.chofer_id ? 'Ocultar Recorrido' : 'Ver Recorrido (1h)'}
                                  </button>
                                  {loadingHistory && showHistory === driver.chofer_id && (
                                     <div className="flex items-center justify-center gap-1 mt-2">
                                        <Loader2 className="animate-spin text-zinc-400" size={10} />
                                        <p className="text-[9px] text-zinc-400 italic">Cargando...</p>
                                     </div>
                                  )}
                              </div>
                           </Popup>
                        </Marker>
                    );
                 })}
              </MapContainer>
          </div>
        )}

        {activeTab === "clientes" && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300 flex flex-col w-full">

            <div className="overflow-x-auto pb-1 mb-6">
              <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800 w-max min-w-full sm:w-fit">
                <button 
                  onClick={() => setActiveClientesSubTab("gestion")}
                  className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeClientesSubTab === 'gestion' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  <Users size={16} /> Clientes
                </button>
                <button 
                  onClick={() => setActiveClientesSubTab("promos")}
                  className={`flex items-center gap-2 px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeClientesSubTab === 'promos' ? 'bg-[#0D6EFD] text-white shadow-[0_0_15px_rgba(13,110,253,0.3)]' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  <Tag size={16} /> Promociones
                </button>
              </div>
            </div>

            <div className={activeClientesSubTab === "gestion" ? "block animate-in fade-in duration-300 w-full" : "hidden"}>
              <div className="flex flex-col gap-8">
                 {/* BLOQUE 1: VALIDAR */}
                 <div>
                    <ValidacionUsuariosAdmin />
                 </div>

                 {/* SEPARACIÓN VISUAL ELEGANTE */}
                 <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-zinc-700 to-transparent my-2 opacity-50"></div>

                 {/* BLOQUE 2: GESTIÓN DE PUNTOS */}
                 <div>
                    <div className="flex justify-between items-center mb-6">
                       <div>
                          <h2 className="text-2xl font-black text-white">Gestión de Puntos</h2>
                          <p className="text-zinc-500 text-sm">Administra los puntos y viajes gratis de tus clientes.</p>
                       </div>
                    </div>

                    {loadingClientes ? <div className="p-12 text-center"><Loader2 className="animate-spin inline-block text-blue-500" /></div> : (
                      <div className="overflow-x-auto rounded-2xl bg-zinc-900 border border-zinc-800">
                        <table className="w-full text-left text-sm" style={{ minWidth: '520px' }}>
                          <thead className="bg-zinc-900 text-zinc-500 font-bold uppercase text-[10px] tracking-wider border-b border-zinc-800">
                            <tr>
                              <th className="px-6 py-4">Cliente</th>
                              <th className="px-6 py-4">Teléfono</th>
                              <th className="px-6 py-4">Puntos</th>
                              <th className="px-6 py-4">Viajes Gratis</th>
                              <th className="px-6 py-4 text-center">Acciones</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/50">
                            {clientesPuntos.map(c => (
                              <tr key={c.id} className="hover:bg-zinc-800/20 transition-colors">
                                <td className="px-6 py-4 font-bold text-white">{c.nombre || c.email}</td>
                                <td className="px-6 py-4 text-zinc-400">{c.telefono || 'Sin teléfono'}</td>
                                <td className="px-6 py-4 font-mono text-blue-400">{c.puntos_actuales}</td>
                                <td className="px-6 py-4 font-mono text-amber-500">{c.viajes_gratis}</td>
                                <td className="px-6 py-4 text-center">
                                  <button onClick={() => setEditCliente(c)} className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-700 rounded-lg">
                                    <Edit3 size={16} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Modal Edición de Puntos */}
                    {editCliente && (
                      <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-sm w-full relative shadow-2xl">
                          <button onClick={() => setEditCliente(null)} className="absolute right-6 top-6 text-zinc-500 hover:text-white">✕</button>
                          <h3 className="text-xl text-white font-black mb-1">Ajustar Saldo</h3>
                          <p className="text-zinc-500 text-sm mb-6">{editCliente.nombre || editCliente.email}</p>
                          
                          <form onSubmit={handleUpdatePuntos} className="space-y-4">
                            <div>
                              <label className="text-[10px] text-zinc-500 mb-1 block uppercase font-black">Puntos Actuales</label>
                              <input type="number" required value={editCliente.puntos_actuales} onChange={e=>setEditCliente({...editCliente, puntos_actuales: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white outline-none" />
                            </div>
                            <div>
                              <label className="text-[10px] text-zinc-500 mb-1 block uppercase font-black">Viajes Gratis</label>
                              <input type="number" required value={editCliente.viajes_gratis} onChange={e=>setEditCliente({...editCliente, viajes_gratis: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white outline-none" />
                            </div>
                            <button type="submit" disabled={updatingCliente} className="w-full bg-blue-600 text-white font-bold py-3.5 rounded-xl disabled:opacity-50">
                              {updatingCliente ? <Loader2 className="animate-spin mx-auto" size={18} /> : "Actualizar Beneficios"}
                            </button>
                          </form>
                        </div>
                      </div>
                    )}
                 </div>
              </div>
            </div>

            <div className={activeClientesSubTab === "promos" ? "block animate-in fade-in duration-300 w-full" : "hidden"}>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div>
                  <h2 className="text-2xl font-black mb-2 text-white">Nueva Promoción</h2>
                  <p className="text-zinc-400 mb-6 text-sm">Ofrece beneficios para clientes o conductores.</p>
                  {promoError && <div className="mb-4 bg-red-500/10 border border-red-500/30 text-red-500 px-4 py-3 rounded-lg text-sm">{promoError}</div>}
                  <form onSubmit={handleAltaPromocion} className="flex flex-col gap-4">
                      <input type="text" required value={promoTitulo} onChange={e=>setPromoTitulo(e.target.value)} placeholder="Título interactivo (Ej: Descuento 20% Lunes)" className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                      <textarea required value={promoDesc} onChange={e=>setPromoDesc(e.target.value)} placeholder="Descripción detallada de la oferta..." rows={3} className="bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
                      
                      <div className="form-grid">
                        <div>
                          <label className="text-xs text-zinc-500 block mb-1">Tipo Descuento</label>
                          <select value={promoTipoDescuento} onChange={e=>setPromoTipoDescuento(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white focus:ring-2 focus:ring-blue-500 outline-none">
                            <option value="porcentaje">Porcentaje (%)</option>
                            <option value="fijo">Fijo ($)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs text-zinc-500 block mb-1">Valor a descontar</label>
                          <input type="number" required value={promoValorDescuento} onChange={e=>setPromoValorDescuento(Number(e.target.value))} placeholder="Ej: 20" className="w-full bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                      </div>

                      <div>
                         <label className="text-xs text-zinc-500 block mb-1">Puntos requeridos (Solo Choferes)</label>
                         <input type="number" required min="0" value={promoPuntos} onChange={e=>setPromoPuntos(Number(e.target.value))} placeholder="Ej: 50" className="w-full bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-xl text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                      </div>

                      <button type="submit" disabled={loadingPromo} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 mt-2 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                          {loadingPromo ? <Loader2 className="animate-spin" size={20} /> : "Publicar Promoción"}
                      </button>
                  </form>
                </div>
                <div className="relative flex flex-col p-6 border-l lg:border-l-zinc-800 lg:border-t-0 border-t border-zinc-800 mt-6 lg:mt-0">
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2"><Gift size={22} className="text-blue-500"/> Promociones Activas</h3>
                    <div className="flex flex-col gap-4 overflow-y-auto max-h-[440px]">
                        {promociones.map(promo => (
                            <div key={promo.id} className="bg-zinc-900/80 border border-blue-900/30 p-5 rounded-xl">
                                 <div className="flex justify-between items-start gap-4">
                                    <div>
                                        <h4 className="font-bold text-white text-lg">{promo.titulo}</h4>
                                        <p className="text-zinc-400 text-sm mb-2">{promo.descripcion}</p>
                                    </div>
                                    <Link to={`/promocion/${promo.id}`} className="bg-white/5 hover:bg-white/10 p-2 rounded-lg text-blue-400 transition-all shrink-0" title="Ver Vista Pública">
                                        <ChevronRight size={18} />
                                    </Link>
                                 </div>
                                 <div className="flex gap-2 flex-wrap mt-2">
                                    {promo.puntos_requeridos > 0 && (
                                        <div className="text-xs font-bold text-orange-400 bg-orange-950/40 px-3 py-1.5 rounded-lg border border-orange-500/20">{promo.puntos_requeridos} PUNTOS</div>
                                    )}
                                    {promo.valor_descuento > 0 && (
                                        <div className="text-xs font-bold text-emerald-400 bg-emerald-950/40 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                                           - {promo.tipo_descuento === 'porcentaje' ? `${promo.valor_descuento}%` : `$${promo.valor_descuento}`}
                                        </div>
                                    )}
                                 </div>
                            </div>
                        ))}
                    </div>
                </div>
              </div>
            </div>
          </div>
        )}



      </div>

      {sosAlert && (
          <div className="fixed inset-0 z-[9999] bg-red-950/90 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-red-900 border-4 border-red-500 rounded-3xl p-12 max-w-xl w-full text-center shadow-2xl">
                   <AlertTriangle size={80} className="mx-auto text-red-500 animate-pulse mb-6" />
                   <h1 className="text-5xl font-black text-white mb-2">¡ALERTA SOS!</h1>
                   <p className="text-xl text-red-200 font-bold mb-6">Conductor: {sosAlert.nombre}</p>
                   <div className="flex gap-4">
                       <a href={`https://www.google.com/maps/search/?api=1&query=${sosAlert.lat},${sosAlert.lng}`} target="_blank" className="flex-1 bg-white text-red-900 font-black py-4 rounded-xl">RASTREAR</a>
                       <button onClick={() => setSosAlert(null)} className="flex-1 bg-red-950 text-white font-bold py-4 rounded-xl">Ignorar</button>
                   </div>
              </div>
          </div>
      )}
    </div>
  );
}
