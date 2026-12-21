import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * Botones grandes para elegir una opción (turno, categoría): se ven también en celular, a diferencia
 * de las pestañas de filtro. Cada opción lleva su ícono.
 */
export function ElegirUno<T extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
  className = '',
}: {
  opciones: Array<{ id: T; texto: string; icono?: LucideIcon }>;
  valor: T;
  onCambiar: (valor: T) => void;
  etiqueta: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={`flex flex-wrap gap-2 ${className}`}>
      {opciones.map((o) => {
        const elegido = valor === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={elegido}
            onClick={() => onCambiar(o.id)}
            className={`inline-flex min-h-11 grow items-center justify-center gap-2 rounded-fk border px-4 text-sm whitespace-nowrap transition-colors sm:grow-0 ${
              elegido ? 'border-fk-fiordo bg-fk-fiordo font-semibold text-fk-blanco' : 'border-fk-borde bg-fk-blanco font-medium text-fk-grafito hover:bg-fk-niebla'
            }`}
          >
            {o.icono && <o.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}

/** Rótulo arriba de un grupo de botones (un `Campo` es un <label> y tocar el texto elegiría el primer botón). */
export function Grupo({ etiqueta, children, className = '' }: { etiqueta: string; children: ReactNode; className?: string }) {
  return (
    <div data-campo={etiqueta} className={`grid min-w-0 content-start gap-1.5 ${className}`}>
      <span className="fk-rotulo text-[13px] font-semibold text-fk-grafito">{etiqueta}</span>
      {children}
    </div>
  );
}
