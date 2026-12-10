import { Clock, Users, Compass, Check, MapPin, Star } from 'lucide-react';
import type { TurismoPaquete } from '../../types/turismo';

interface TurismoPaqueteCardProps {
  paquete: TurismoPaquete;
  esSocioVip?: boolean;
  descuentoSocioPct?: number;
  onSelect?: (paquete: TurismoPaquete) => void;
  actionLabel?: string;
  readOnly?: boolean;
}

export const formatPrecioARS = (value: number) =>
  `$${Math.round(value).toLocaleString('es-AR')}`;

export default function TurismoPaqueteCard({
  paquete,
  esSocioVip = false,
  descuentoSocioPct = 0,
  onSelect,
  actionLabel = 'Reservar',
  readOnly = false,
}: TurismoPaqueteCardProps) {
  const aplicaDesc = esSocioVip && descuentoSocioPct > 0 && paquete.tipo_precio !== 'a_cotizar';
  const precioBase = Number(paquete.precio_base || 0);
  const precioFinal = aplicaDesc
    ? precioBase * (1 - descuentoSocioPct / 100)
    : precioBase;

  const tags: string[] = [];
  if (paquete.incluye_ida_vuelta) tags.push('Ida y vuelta');
  if (paquete.incluye_espera) tags.push('Incluye espera');
  if (paquete.incluye_peajes) tags.push('Peajes incluidos');

  return (
    <div className="glass-panel rounded-3xl overflow-hidden flex flex-col justify-between border border-white/10 hover:border-teal-400/40 transition-all duration-300 shadow-xl group">
      {/* Portada: siempre <img> real cuando hay URL (protegida en .light-theme) */}
      <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-[#071B4D] via-teal-900/80 to-cyan-950">
        {paquete.imagen_url ? (
          <img
            src={paquete.imagen_url}
            alt={paquete.titulo}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center opacity-25">
            <Compass size={64} className="text-teal-300" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30 pointer-events-none" />

        {/* Badges superiores */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-black/60 text-teal-300 border border-teal-400/30 backdrop-blur-md">
            {paquete.categoria}
          </span>
          <div className="flex items-center gap-1.5">
            {paquete.destacado && (
              <span className="px-2 py-1 rounded-full text-[10px] font-black uppercase bg-blue-600/90 text-white flex items-center gap-1">
                <Star size={11} className="fill-current" /> Destacado
              </span>
            )}
            {aplicaDesc && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-400 text-zinc-950 shadow">
                -{Math.round(descuentoSocioPct)}% SOCIO
              </span>
            )}
          </div>
        </div>

        {/* Info inferior sobre portada */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-xs text-white/95">
          <span className="inline-flex items-center gap-1.5 bg-black/55 px-2.5 py-1 rounded-lg backdrop-blur-sm truncate">
            <MapPin size={13} className="text-teal-400 shrink-0" />
            <span className="truncate font-semibold">{paquete.destino_nombre}</span>
          </span>
          <span className="inline-flex items-center gap-1 bg-black/55 px-2.5 py-1 rounded-lg backdrop-blur-sm shrink-0 font-semibold">
            <Users size={13} className="text-cyan-400" />
            {paquete.capacidad_max}
          </span>
        </div>
      </div>

      {/* Cuerpo */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <h3 className="text-lg font-black text-white tracking-tight leading-snug">
            {paquete.titulo}
          </h3>
          {paquete.subtitulo && (
            <p className="text-xs text-teal-300/90 font-semibold">{paquete.subtitulo}</p>
          )}
          {paquete.descripcion && (
            <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
              {paquete.descripcion}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {paquete.duracion_estimada && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-300">
                <Clock size={12} className="text-cyan-400" />
                {paquete.duracion_estimada}
              </span>
            )}
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-teal-500/10 border border-teal-500/20 text-teal-300"
              >
                <Check size={12} /> {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Footer precio + CTA */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
          <div>
            {paquete.tipo_precio === 'a_cotizar' ? (
              <>
                <span className="text-[11px] text-zinc-400 block">Modalidad</span>
                <span className="text-base font-black text-cyan-400">A cotizar</span>
              </>
            ) : (
              <>
                {aplicaDesc ? (
                  <span className="text-xs text-zinc-500 line-through block">
                    {formatPrecioARS(precioBase)}
                  </span>
                ) : (
                  <span className="text-[11px] text-zinc-400 block">
                    {paquete.tipo_precio === 'por_persona' ? 'Por pasajero' : 'Tarifa móvil'}
                  </span>
                )}
                <span className="text-xl font-black text-emerald-400">
                  {formatPrecioARS(precioFinal)}
                </span>
              </>
            )}
          </div>

          {!readOnly && onSelect && (
            <button
              onClick={() => onSelect(paquete)}
              className="px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-[#0D6EFD] hover:bg-blue-500 text-white shadow-[0_0_15px_rgba(13,110,253,0.35)] active:scale-95 transition-all"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
