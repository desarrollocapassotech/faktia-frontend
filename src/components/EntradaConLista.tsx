import { useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { normalizarBusqueda } from '@/lib/formato';
import { SugerenciasTexto } from './SugerenciasTexto';
import { Entrada } from './ui';

/**
 * Campo de texto con una lista para elegir (ej.: la unidad). Se puede elegir o escribir algo que no está.
 * `onValueChange` avisa al elegir o al salir del campo, no con cada letra: "m" todavía puede ser "m²".
 */
export function EntradaConLista({
  value,
  onValueChange,
  opciones,
  maxLength,
}: {
  value: string;
  onValueChange: (texto: string) => void;
  opciones: string[];
  maxLength?: number;
}) {
  /** Lo que se está escribiendo; null si no se tocó. */
  const [borrador, setBorrador] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(false);
  const [activa, setActiva] = useState(-1);
  const campoRef = useRef<HTMLSpanElement>(null);
  const idLista = useId();

  // Sin escribir se ven todas, aunque ya haya una elegida.
  const q = normalizarBusqueda((borrador ?? '').trim());
  const filas = q ? opciones.filter((o) => normalizarBusqueda(o).includes(q)) : opciones;
  const visible = abierta && filas.length > 0;
  const marcada = visible ? filas[activa] : undefined;

  function abrir() {
    setActiva(-1);
    setAbierta(true);
  }

  function confirmar(texto: string | null) {
    setAbierta(false);
    setBorrador(null);
    if (texto !== null && texto.trim() !== value) onValueChange(texto.trim());
  }

  return (
    <span ref={campoRef} className="relative block">
      <Entrada
        value={borrador ?? value}
        onChange={(e) => {
          setBorrador(e.target.value);
          abrir();
        }}
        onFocus={(e) => {
          e.target.select();
          abrir();
        }}
        onClick={() => !abierta && abrir()}
        onBlur={() => confirmar(borrador)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!visible) return abrir();
            setActiva((i) => (e.key === 'ArrowDown' ? Math.min(filas.length - 1, i + 1) : Math.max(0, i - 1)));
          } else if (e.key === 'Enter' && (marcada !== undefined || borrador !== null)) {
            e.preventDefault();
            confirmar(marcada ?? borrador);
          } else if (e.key === 'Escape' && visible) {
            e.preventDefault();
            e.stopPropagation();
            setAbierta(false);
          }
        }}
        role="combobox"
        aria-expanded={visible}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={marcada !== undefined ? `${idLista}-${activa}` : undefined}
        autoComplete="off"
        maxLength={maxLength}
        className="pr-8 text-ellipsis"
      />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-fk-gris-texto" strokeWidth={2} aria-hidden />
      {visible && (
        <SugerenciasTexto id={idLista} ancla={campoRef} opciones={filas.map((o) => ({ id: o, texto: o }))} activa={activa} onActivar={setActiva} onElegir={(o) => confirmar(o.texto)} />
      )}
    </span>
  );
}
