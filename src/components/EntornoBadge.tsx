import { useEffect, useRef, useState } from 'react';
import { ServerCog } from 'lucide-react';
import { ENTORNO } from '@/lib/entorno';

/**
 * Aviso de que la app no es producción (igual que en Vialto): un badge ámbar lleno en la barra de
 * arriba ("Entorno · QA" / "Entorno · Local"). Al tocarlo abre el detalle: API y base de datos.
 * Es distinto del "Ambiente de pruebas" de ARCA, que depende de cada empresa. En producción no se muestra.
 */
export function EntornoBadge({ className = '' }: { className?: string }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Es un menú: se cierra al tocar afuera o con Escape.
  useEffect(() => {
    if (!abierto) return;
    function alTocar(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false);
    }
    function alTeclear(e: KeyboardEvent) {
      if (e.key === 'Escape') setAbierto(false);
    }
    document.addEventListener('mousedown', alTocar);
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('mousedown', alTocar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [abierto]);

  if (!ENTORNO) return null;

  const filas = [
    { etiqueta: 'Entorno', valor: ENTORNO.nombre },
    { etiqueta: 'API', valor: ENTORNO.apiUrl },
    { etiqueta: 'Base de datos (Neon)', valor: ENTORNO.baseDeDatos ?? '—' },
  ];

  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-haspopup="dialog"
        data-tooltip={abierto ? undefined : 'Ver el detalle del entorno'}
        className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-fk-badge bg-fk-pendiente-texto px-3 ring-1 ring-fk-blanco-roto/40 text-xs font-bold tracking-[0.12em] text-fk-blanco uppercase transition-opacity hover:opacity-90"
      >
        <span className="relative flex h-2 w-2" aria-hidden>
          <span className="absolute inline-flex h-full w-full rounded-full bg-fk-blanco opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-fk-blanco" />
        </span>
        <ServerCog className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
        <span className="max-sm:hidden">Entorno ·</span> {ENTORNO.nombre}
      </button>

      {abierto && (
        <div
          role="dialog"
          aria-label="Detalle del entorno"
          className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-1rem)] rounded-fk-modal border border-fk-borde bg-fk-blanco p-4 text-left shadow-fk-modal"
        >
          <p className="fk-etiqueta">Entorno de {ENTORNO.nombre}</p>
          <p className="mt-1 text-sm text-fk-gris-texto">No es producción: los datos no son reales.</p>
          <dl className="mt-3 space-y-2">
            {filas.map((f) => (
              <div key={f.etiqueta}>
                <dt className="text-xs text-fk-gris-texto">{f.etiqueta}</dt>
                <dd className="break-all text-sm font-medium text-fk-grafito">{f.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
