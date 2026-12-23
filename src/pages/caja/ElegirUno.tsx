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
  llenar = false,
  className = '',
}: {
  opciones: Array<{ id: T; texto: string; icono?: LucideIcon }>;
  valor: T;
  onCambiar: (valor: T) => void;
  etiqueta: string;
  /** Ocupa todo el ancho, con columnas iguales (en un formulario, para que quede alineado con los campos). */
  llenar?: boolean;
  className?: string;
}) {
  const disposicion = llenar ? `grid gap-2 ${COLUMNAS[opciones.length] ?? 'grid-cols-2 sm:grid-cols-4'}` : 'flex flex-wrap gap-2';
  return (
    <div role="radiogroup" aria-label={etiqueta} className={`${disposicion} ${className}`}>
      {opciones.map((o) => {
        const elegido = valor === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={elegido}
            onClick={() => onCambiar(o.id)}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-fk border text-sm whitespace-nowrap transition-colors ${llenar ? 'min-w-0 px-2' : 'grow px-4 sm:grow-0'} ${
              elegido ? 'border-fk-fiordo bg-fk-fiordo font-semibold text-fk-blanco' : 'border-fk-borde bg-fk-blanco font-medium text-fk-grafito hover:bg-fk-niebla'
            }`}
          >
            {o.icono && <o.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />}
            <span className={llenar ? 'truncate' : undefined}>{o.texto}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Columnas según cuántas opciones hay (clases literales para que Tailwind las genere). Con 4, en celular van de a 2. */
const COLUMNAS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
};

/** Rótulo arriba de un grupo de botones (un `Campo` es un <label> y tocar el texto elegiría el primer botón). */
export function Grupo({ etiqueta, children, className = '' }: { etiqueta: string; children: ReactNode; className?: string }) {
  return (
    <div data-campo={etiqueta} className={`grid min-w-0 content-start gap-1.5 ${className}`}>
      <span className="fk-rotulo text-[13px] font-semibold text-fk-grafito">{etiqueta}</span>
      {children}
    </div>
  );
}
