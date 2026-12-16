import { useLayoutEffect, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';

export interface Sugerencia {
  id: string;
  texto: string;
  /** Dato corto a la derecha (ej.: el importe). */
  detalle?: string;
}

const ALTO_MAXIMO = 264;

/**
 * Lista de sugerencias debajo de un campo de texto (arriba si abajo no entra). Va en un portal para que no
 * la corten las tarjetas. El foco queda en el campo, que maneja las flechas, Enter y Escape.
 */
export function SugerenciasTexto({
  id,
  ancla,
  opciones,
  activa,
  onActivar,
  onElegir,
}: {
  id: string;
  ancla: RefObject<HTMLElement | null>;
  opciones: Sugerencia[];
  /** Índice marcado con el teclado o el mouse; -1 si ninguno. */
  activa: number;
  onActivar: (indice: number) => void;
  onElegir: (s: Sugerencia) => void;
}) {
  const [pos, setPos] = useState<{ left: number; width: number; maxHeight: number; top?: number; bottom?: number } | null>(null);

  useLayoutEffect(() => {
    const ubicar = () => {
      const r = ancla.current?.getBoundingClientRect();
      if (!r) return;
      // En celular el teclado tapa la parte de abajo: cuenta solo lo que se ve.
      const alto = window.visualViewport?.height ?? window.innerHeight;
      const abajo = alto - r.bottom - 12;
      const arriba = r.top - 12;
      const comun = { left: r.left, width: r.width };
      if (abajo >= 160 || abajo >= arriba) setPos({ ...comun, top: r.bottom + 4, maxHeight: Math.max(96, Math.min(ALTO_MAXIMO, abajo)) });
      else setPos({ ...comun, bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(ALTO_MAXIMO, arriba) });
    };
    ubicar();
    // El campo crece al escribir varios renglones.
    const tamano = new ResizeObserver(ubicar);
    if (ancla.current) tamano.observe(ancla.current);
    window.addEventListener('resize', ubicar);
    window.addEventListener('scroll', ubicar, true);
    window.visualViewport?.addEventListener('resize', ubicar);
    return () => {
      tamano.disconnect();
      window.removeEventListener('resize', ubicar);
      window.removeEventListener('scroll', ubicar, true);
      window.visualViewport?.removeEventListener('resize', ubicar);
    };
  }, [ancla]);

  if (!pos) return null;
  return createPortal(
    <ul id={id} role="listbox" aria-label="De tu biblioteca" className="fixed z-[300] overflow-y-auto rounded-fk border border-fk-borde bg-fk-blanco py-1 shadow-lg" style={pos}>
      {opciones.map((o, i) => (
        <li
          key={o.id}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === activa}
          ref={i === activa ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
          onMouseEnter={() => onActivar(i)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onElegir(o)}
          className={`flex min-h-10 cursor-pointer items-center gap-3 px-3 py-2 text-sm text-fk-grafito ${i === activa ? 'bg-fk-niebla' : ''}`}
        >
          <span className="line-clamp-2 min-w-0 flex-1">{o.texto}</span>
          {o.detalle && <span className="fk-num shrink-0 text-fk-gris-texto">{o.detalle}</span>}
        </li>
      ))}
    </ul>,
    document.body,
  );
}
