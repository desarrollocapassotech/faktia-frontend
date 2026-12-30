import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type CSSProperties,
  type InputHTMLAttributes,
  type KeyboardEvent as EventoTeclado,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, ChevronRight, CircleHelp, Ellipsis, Eye, EyeOff, FlaskConical, Plus, SlidersHorizontal, X, type LucideIcon } from 'lucide-react';
import { guiaDeModal } from '@/guias';
import { abrirGuia } from '@/guias/estado';
import { AyudaTarjeta } from './AyudaTarjeta';
import { ApiError } from '@/lib/api';
import { EVENTO_CAMBIO, marcarErrores } from '@/lib/erroresDeCampo';
import { useCierreConAviso } from '@/lib/cambios';
import { useErrorDeCampo } from '@/lib/useErrorDeCampo';
import { useCargadorEsquina, useRegistroCargador } from '@/lib/cargador';
import { normalizarBusqueda, type Estado, type Tono } from '@/lib/formato';
import { etiquetaDirOrden, type OrdenColumna } from '@/lib/orden';
import { leerNumero, numeroEditable } from '@/lib/numeros';
import { claseBoton, type Variante } from './estilos';

export const claseInput =
  'min-h-10 w-full rounded-fk border border-fk-borde bg-fk-blanco px-3 py-2 text-sm text-fk-grafito placeholder:text-fk-placeholder aria-[invalid=true]:border-fk-error-texto disabled:cursor-not-allowed disabled:bg-fk-blanco-roto disabled:text-fk-gris-texto';

/** Mismo input, con el texto en color de placeholder (select sin elegir, fecha vacía). */
const claseInputVacio = claseInput.replace('text-fk-grafito', 'text-fk-placeholder');

/** Input de archivo: el botón nativo con forma de botón terciario. */
export const claseArchivo =
  'block w-full text-sm text-fk-gris-texto file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-fk file:border file:border-fk-fiordo file:bg-transparent file:px-4 file:text-sm file:font-semibold file:text-fk-fiordo hover:file:bg-fk-niebla';

export function Boton({
  variante = 'primario',
  cargando,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean }) {
  return (
    <button type="button" {...props} disabled={props.disabled || cargando} className={`${claseBoton(variante)} ${className}`}>
      {cargando && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

/** Botón cuadrado con solo un ícono (acciones de una fila). `etiqueta` va como tooltip y para lectores de pantalla. */
export function BotonIcono({
  etiqueta,
  icono: Icono,
  peligro,
  cargando,
  className = '',
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  etiqueta: string;
  icono: LucideIcon;
  /** Acción destructiva (quitar, eliminar): se pinta de rojo al pasar el mouse. */
  peligro?: boolean;
  cargando?: boolean;
}) {
  return (
    <button
      type="button"
      data-tooltip={etiqueta}
      aria-label={etiqueta}
      {...props}
      disabled={props.disabled || cargando}
      // 40 px en celular (se tocan con el dedo), 32 px desde sm.
      className={`fk-boton-icono inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk border border-fk-borde transition-colors sm:h-8 sm:w-8 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent ${
        peligro
          ? 'text-fk-gris-texto hover:border-fk-error-texto/40 hover:bg-fk-error-fondo hover:text-fk-error-texto'
          : 'text-fk-fiordo hover:bg-fk-niebla'
      } ${className}`}
    >
      {cargando ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <Icono className="h-4 w-4" strokeWidth={1.75} />
      )}
    </button>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  error: errorPropio,
  obligatorio,
  claseRotulo = '',
  children,
  className = '',
}: {
  etiqueta: string;
  ayuda?: ReactNode;
  /** Mensaje de error del campo; se muestra debajo, en el color de error. Los de validación y los del servidor salen solos. */
  error?: string | null;
  /** Asterisco cuando el control no lleva `required` (con `required` sale solo). */
  obligatorio?: boolean;
  claseRotulo?: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLLabelElement>(null);
  const errorDeCampo = useErrorDeCampo(ref);
  const error = errorPropio || errorDeCampo;
  return (
    <label
      ref={ref}
      data-campo={etiqueta}
      data-obligatorio={obligatorio || undefined}
      data-con-error={error ? '' : undefined}
      className={`grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5 ${className}`}>
      <span className={`fk-rotulo text-[13px] font-semibold text-fk-grafito ${claseRotulo}`}>{etiqueta}</span>
      {children}
      {error ? (
        <span className="block text-[13px] text-fk-error-texto">{error}</span>
      ) : (
        ayuda && <span className="block text-xs text-fk-gris-texto">{ayuda}</span>
      )}
    </label>
  );
}

/** Fecha u hora sin valor: el navegador muestra "dd/mm/aaaa", que tiene que verse como placeholder. */
const TIPOS_CON_MASCARA = ['date', 'time', 'datetime-local', 'month'];

export function Entrada(props: ComponentProps<'input'>) {
  const vacia = TIPOS_CON_MASCARA.includes(props.type ?? '') && (props.value === '' || props.value == null);
  return <input {...props} className={`${vacia ? claseInputVacio : claseInput} ${props.className ?? ''}`} />;
}

/** Contraseña con botón para mostrarla u ocultarla (login y registro). */
export function EntradaPassword(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [ver, setVer] = useState(false);
  const texto = ver ? 'Ocultar contraseña' : 'Mostrar contraseña';
  return (
    <span className="relative block">
      <Entrada {...props} type={ver ? 'text' : 'password'} className={`pr-11 ${props.className ?? ''}`} />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        disabled={props.disabled}
        aria-label={texto}
        aria-pressed={ver}
        data-tooltip={texto}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-fk text-fk-gris-texto hover:text-fk-fiordo disabled:opacity-50"
      >
        {ver ? <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.75} /> : <Eye className="h-[18px] w-[18px]" strokeWidth={1.75} />}
      </button>
    </span>
  );
}

/**
 * Campo numérico en formato argentino: muestra "30.800" o "1.540,50" y se escribe con coma decimal
 * (también acepta el punto por costumbre). Devuelve el valor normalizado ("1540.5"; "" si no es un número).
 */
export function EntradaNumero({
  value,
  onValueChange,
  maxDecimales = 2,
  sinNegativos,
  mayorACero,
  onFocus,
  onBlur,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string | number | null | undefined;
  onValueChange: (valor: string) => void;
  maxDecimales?: number;
  /** Solo cifras, punto y coma: no se puede escribir el signo menos ni letras. */
  sinNegativos?: boolean;
  /** El 0 no pasa la validación del formulario. */
  mayorACero?: boolean;
}) {
  const [editando, setEditando] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.setCustomValidity(mayorACero && value !== '' && !(Number(value) > 0) ? 'Tiene que ser mayor a 0.' : '');
  }, [mayorACero, value]);
  return (
    <Entrada
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={`text-right tabular-nums ${props.className ?? ''}`}
      value={editando ?? numeroEditable(value, maxDecimales)}
      onFocus={(e) => {
        setEditando(numeroEditable(value, maxDecimales));
        onFocus?.(e);
      }}
      onChange={(e) => {
        const texto = sinNegativos ? e.target.value.replace(/[^\d.,]/g, '') : e.target.value;
        setEditando(texto);
        const n = leerNumero(texto);
        onValueChange(n === null ? '' : String(n));
      }}
      onBlur={(e) => {
        setEditando(null);
        onBlur?.(e);
      }}
    />
  );
}

/** Sin nada elegido (`value=""`: "Elegí…", "Todos"), el texto se ve como placeholder; las opciones de la lista, normales. */
export function Selector(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const vacio = props.value === '';
  return <select {...props} className={`${vacio ? claseInputVacio : claseInput} min-w-0 text-ellipsis [&>option]:text-fk-grafito ${props.className ?? ''}`} />;
}

/**
 * Para que el navegador valide un campo que no es un input (selector con buscador, texto con formato): un
 * input invisible con su valor. Si falta, el error se ve en el campo y el foco pasa al control de verdad.
 */
export function ControlObligatorio({ value, disabled, elegir, onFocus }: { value: string; disabled?: boolean; elegir?: boolean; onFocus: () => void }) {
  return <input required value={value} onChange={() => undefined} disabled={disabled} data-elegir={elegir ? '' : undefined} onFocus={onFocus} tabIndex={-1} aria-hidden className="sr-only" />;
}

export type OpcionSelector = { value: string; label: string };

/** Alto aproximado de la lista desplegada, para saber si entra debajo del campo. */
const ALTO_LISTA = 360;

/**
 * Select con buscador (combobox) para listas largas, como el de Vialto. `value: ""` es "sin elegir"
 * (la primera opción, con el texto de `placeholder`). Flechas para moverse, Enter elige, Escape cierra.
 * Para elegir algo guardado (cliente, proveedor, obra, material) usar su selector (`SelectorCliente`…), que
 * además deja crearlo ahí mismo con `onCrear`.
 */
export function SelectorBuscable({
  value,
  onChange,
  opciones,
  placeholder = 'Todos',
  placeholderBusqueda = 'Buscar…',
  'aria-label': ariaLabel,
  className = '',
  disabled,
  required,
  onCrear,
  textoCrear = 'Nuevo',
}: {
  value: string;
  onChange: (value: string) => void;
  opciones: OpcionSelector[];
  disabled?: boolean;
  required?: boolean;
  /** Botón al pie de la lista para crear lo que no está. Recibe lo que se venía buscando. */
  onCrear?: (busqueda: string) => void;
  textoCrear?: string;
  placeholder?: string;
  placeholderBusqueda?: string;
  'aria-label'?: string;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [activa, setActiva] = useState(0);
  const botonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number } | null>(null);
  const idLista = useId();

  // La primera fila es "sin elegir" ; después, las opciones que coinciden con lo buscado.
  const filas = useMemo(() => {
    const q = normalizarBusqueda(busqueda.trim());
    const filtradas = q ? opciones.filter((o) => normalizarBusqueda(o.label).includes(q)) : opciones;
    return [{ value: '', label: placeholder }, ...filtradas];
  }, [opciones, busqueda, placeholder]);

  useLayoutEffect(() => {
    if (!abierto) return;
    function ubicar() {
      const r = botonRef.current?.getBoundingClientRect();
      if (!r) return;
      const ancho = { left: r.left, width: Math.max(r.width, 240) };
      // Sin lugar abajo (ej.: el último campo de un modal), se abre para arriba.
      const abajo = window.innerHeight - r.bottom;
      setPos(abajo < ALTO_LISTA && r.top > abajo ? { bottom: window.innerHeight - r.top + 4, ...ancho } : { top: r.bottom + 4, ...ancho });
    }
    ubicar();
    window.addEventListener('resize', ubicar);
    window.addEventListener('scroll', ubicar, true);
    return () => {
      window.removeEventListener('resize', ubicar);
      window.removeEventListener('scroll', ubicar, true);
    };
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    function onMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      if (botonRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      cerrar();
    }
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [abierto]);

  // Mantener visible la opción marcada con el teclado.
  useEffect(() => {
    listaRef.current?.querySelector<HTMLElement>(`[data-indice="${activa}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activa]);

  function abrir() {
    setBusqueda('');
    setActiva(Math.max(0, filas.findIndex((f) => f.value === value)));
    setAbierto(true);
  }

  function cerrar(devolverFoco = false) {
    setAbierto(false);
    setPos(null);
    if (devolverFoco) botonRef.current?.focus();
  }

  function elegir(v: string) {
    onChange(v);
    cerrar(true);
  }

  function crear() {
    if (!onCrear) return;
    cerrar();
    onCrear(busqueda.trim());
  }

  function onTecla(e: EventoTeclado<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiva((i) => Math.min(filas.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiva((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const fila = filas[activa];
      if (fila) elegir(fila.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cerrar(true);
    }
  }

  // Se eligió otro (o se creó ahí mismo): el campo saca su error.
  useEffect(() => {
    botonRef.current?.dispatchEvent(new Event(EVENTO_CAMBIO, { bubbles: true }));
  }, [value]);

  const elegida = opciones.find((o) => o.value === value);

  return (
    <>
      <button
        ref={botonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (abierto ? cerrar() : abrir())}
        className={`${claseInput} flex min-w-0 items-center justify-between gap-2 text-left ${className}`}
      >
        <span className={`min-w-0 truncate ${elegida ? '' : 'text-fk-placeholder'}`}>{elegida?.label ?? placeholder}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-fk-gris-texto" strokeWidth={2} aria-hidden />
      </button>
      {required && <ControlObligatorio value={value} disabled={disabled} elegir onFocus={() => botonRef.current?.focus()} />}
      {abierto &&
        pos &&
        createPortal(
          <div
            ref={panelRef}
            className="fixed z-[300] rounded-fk border border-fk-borde bg-fk-blanco py-1 shadow-lg"
            style={pos}
          >
            <div className="border-b border-fk-borde px-2 pt-1 pb-2">
              <input
                type="search"
                autoFocus
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setActiva(0);
                }}
                onKeyDown={onTecla}
                placeholder={placeholderBusqueda}
                aria-label={placeholderBusqueda}
                role="combobox"
                aria-expanded
                aria-controls={idLista}
                aria-activedescendant={`${idLista}-${activa}`}
                className={`${claseInput} min-h-9 py-1.5`}
              />
            </div>
            <ul ref={listaRef} id={idLista} role="listbox" className="max-h-64 overflow-y-auto py-1">
              {filas.map((f, i) => (
                <li
                  key={f.value || '__todos'}
                  id={`${idLista}-${i}`}
                  data-indice={i}
                  role="option"
                  aria-selected={f.value === value}
                  onMouseEnter={() => setActiva(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => elegir(f.value)}
                  className={`cursor-pointer px-3 py-2 text-sm ${i === activa ? 'bg-fk-niebla' : ''} ${
                    f.value === value ? 'font-semibold text-fk-fiordo' : 'text-fk-grafito'
                  } ${f.value === '' ? 'text-fk-gris-texto' : ''}`}
                >
                  {f.label}
                </li>
              ))}
              {filas.length === 1 && busqueda.trim() && <li className="px-3 py-2 text-xs text-fk-gris-texto">No hay resultados.</li>}
            </ul>
            {onCrear && (
              <div className="border-t border-fk-borde p-1">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={crear}
                  className="flex min-h-10 w-full items-center gap-2 rounded-fk px-2 text-left text-sm font-semibold text-fk-fiordo hover:bg-fk-niebla"
                >
                  <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
                  {textoCrear}
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * Filtros que en escritorio van en la fila (búsqueda y selectores, como siempre) y en celular quedan
 * detrás de un único botón que abre la hoja de filtros (FiltrosMovil): la búsqueda se lleva el ancho.
 * `grupos` suma, solo en celular, opciones que en escritorio se muestran como pestañas (FiltroPestanas).
 */
export function FiltrosPlegables({
  busqueda,
  activos,
  grupos,
  onLimpiar,
  children,
}: {
  busqueda?: ReactNode;
  activos: number;
  grupos?: GrupoFiltro[];
  onLimpiar?: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <div className="flex w-full min-w-0 items-end gap-2 sm:contents">
        {busqueda && <div className="min-w-0 flex-1 sm:flex-none">{busqueda}</div>}
        <FiltrosMovil activos={activos} grupos={grupos} onLimpiar={onLimpiar}>
          {children}
        </FiltrosMovil>
      </div>
      <div className="hidden sm:contents">{children}</div>
    </>
  );
}

export type OpcionFiltro<T extends string> = { id: T; texto: string; icono: LucideIcon };

/** Un filtro de la hoja de celular: opciones para elegir una (estado, tipo) o un sí/no (ver inactivos). */
export type GrupoFiltro =
  | { tipo?: 'opciones'; etiqueta: string; opciones: Array<OpcionFiltro<string>>; valor: string; onCambiar: (valor: string) => void }
  | { tipo: 'interruptor'; etiqueta: string; activo: boolean; onCambiar: (activo: boolean) => void };

/** Un grupo cuenta como aplicado si no está en su valor por defecto (la primera opción, o apagado). */
const grupoAplicado = (g: GrupoFiltro) => (g.tipo === 'interruptor' ? g.activo : g.valor !== g.opciones[0]?.id);

/**
 * Filtros en celular (< 640 px): un único botón (ícono y cuántos filtros hay aplicados) que abre, desde
 * abajo y a pantalla completa, la lista de filtros disponibles. Los cambios se aplican al momento; la hoja
 * se cierra con "Ver resultados", la ✕ o Escape. En escritorio no se dibuja: cada pantalla muestra sus
 * filtros como siempre. `activos` cuenta los filtros de `children`; los de `grupos` se cuentan solos.
 */
export function FiltrosMovil({
  grupos = [],
  activos = 0,
  onLimpiar,
  conTexto = false,
  children,
}: {
  grupos?: GrupoFiltro[];
  activos?: number;
  onLimpiar?: () => void;
  /** Muestra "Filtrar" junto al ícono, para cuando el botón está solo (sin búsqueda al lado). */
  conTexto?: boolean;
  children?: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const total = activos + grupos.filter(grupoAplicado).length;
  // Sin nada para elegir no hay botón.
  if (!children && !grupos.some((g) => g.tipo === 'interruptor' || g.opciones.length > 1)) return null;
  const limpiar = () => {
    for (const g of grupos) {
      if (g.tipo === 'interruptor') g.onCambiar(false);
      else if (g.opciones[0]) g.onCambiar(g.opciones[0].id);
    }
    onLimpiar?.();
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-haspopup="dialog"
        aria-label={total > 0 ? `Filtrar (${total} aplicados)` : 'Filtrar'}
        data-tooltip="Filtrar"
        className={`${claseBoton(total > 0 ? 'secundario' : 'terciario')} shrink-0 px-3 sm:hidden`}
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        {conTexto && <span>Filtrar</span>}
        {total > 0 && <span className="tabular-nums">{total}</span>}
      </button>
      {abierto && (
        <HojaFiltros grupos={grupos} aplicados={total} onLimpiar={limpiar} onCerrar={() => setAbierto(false)}>
          {children}
        </HojaFiltros>
      )}
    </>
  );
}

/** "Mostrar inactivos": casilla en escritorio, botón de filtros en celular. Solo si hay inactivos (ver `hayInactivos`). */
export function FiltroInactivos({ activo, onCambiar }: { activo: boolean; onCambiar: (activo: boolean) => void }) {
  return (
    <>
      <FiltrosMovil grupos={[{ tipo: 'interruptor', etiqueta: 'Mostrar inactivos', activo, onCambiar }]} />
      <label className="flex items-center gap-2 text-sm whitespace-nowrap text-fk-gris-texto max-sm:hidden">
        <input type="checkbox" checked={activo} onChange={(e) => onCambiar(e.target.checked)} />
        Mostrar inactivos
      </label>
    </>
  );
}

function HojaFiltros({
  grupos,
  aplicados,
  onLimpiar,
  onCerrar,
  children,
}: {
  grupos: GrupoFiltro[];
  aplicados: number;
  onLimpiar: () => void;
  onCerrar: () => void;
  children?: ReactNode;
}) {
  const titulo = useId();
  const cerrar = useRef<HTMLButtonElement>(null);
  // La página se vuelve a dibujar con cada filtro que se toca: el efecto (bloquear el scroll, el foco) corre una sola vez.
  const alCerrar = useRef(onCerrar);
  useEffect(() => {
    alCerrar.current = onCerrar;
  });
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const desborde = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cerrar.current?.focus();
    const escape = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && alCerrar.current();
    // Si la pantalla pasa a escritorio con la hoja abierta (girar una tablet), se cierra: ahí los filtros están a la vista.
    const escritorio = window.matchMedia('(min-width: 640px)');
    const alCambiar = () => escritorio.matches && alCerrar.current();
    document.addEventListener('keydown', escape);
    escritorio.addEventListener('change', alCambiar);
    return () => {
      document.body.style.overflow = desborde;
      document.removeEventListener('keydown', escape);
      escritorio.removeEventListener('change', alCambiar);
      anterior?.focus?.();
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titulo}
      className="fk-hoja-filtros fixed inset-0 z-50 flex flex-col bg-fk-blanco sm:hidden"
      onSubmit={(e) => e.stopPropagation()}
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-fk-borde py-2 pr-2 pl-4 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <h2 id={titulo} className="fk-subtitulo">
          Filtros
        </h2>
        <button
          ref={cerrar}
          type="button"
          onClick={onCerrar}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk text-fk-gris-texto hover:bg-fk-niebla hover:text-fk-grafito"
          aria-label="Cerrar filtros"
        >
          <X className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5">
        {grupos.map((g) =>
          g.tipo === 'interruptor' ? (
            <button
              key={g.etiqueta}
              type="button"
              role="switch"
              aria-checked={g.activo}
              onClick={() => g.onCambiar(!g.activo)}
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-fk border border-fk-borde px-4 text-left text-sm font-medium text-fk-grafito"
            >
              {g.etiqueta}
              <span
                aria-hidden
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-fk border ${g.activo ? 'border-fk-fiordo bg-fk-fiordo text-fk-blanco' : 'border-fk-borde bg-fk-blanco'}`}
              >
                {g.activo && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
              </span>
            </button>
          ) : (
            <section key={g.etiqueta}>
              <h3 className="mb-1.5 text-[13px] font-semibold text-fk-grafito">{g.etiqueta}</h3>
              <div role="radiogroup" aria-label={g.etiqueta} className="divide-y divide-fk-borde overflow-hidden rounded-fk border border-fk-borde">
                {g.opciones.map((o) => {
                  const elegida = g.valor === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={elegida}
                      onClick={() => g.onCambiar(o.id)}
                      className={`flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm transition-colors ${
                        elegida ? 'bg-fk-niebla font-semibold text-fk-fiordo' : 'font-medium text-fk-grafito active:bg-fk-niebla/60'
                      }`}
                    >
                      <o.icono className={`h-4 w-4 shrink-0 ${elegida ? '' : 'text-fk-gris-texto'}`} strokeWidth={1.75} aria-hidden />
                      <span className="min-w-0 flex-1">{o.texto}</span>
                      {elegida && <Check className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />}
                    </button>
                  );
                })}
              </div>
            </section>
          ),
        )}
        {children && <div className="fk-hoja-filtros-campos flex flex-col gap-4">{children}</div>}
      </div>
      <footer className="flex shrink-0 gap-3 border-t border-fk-borde px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <button type="button" onClick={onLimpiar} disabled={aplicados === 0} className={`${claseBoton('terciario')} disabled:opacity-50`}>
          Limpiar
        </button>
        <button type="button" onClick={onCerrar} className={`${claseBoton('primario')} flex-1`}>
          Ver resultados
        </button>
      </footer>
    </div>,
    document.body,
  );
}

/**
 * Pestañas de filtro (por estado, por tipo), desde `sm`. En celular no se muestran: las mismas opciones
 * van en la hoja de filtros (pasalas como grupo a FiltrosMovil o FiltrosPlegables). Sin al menos dos
 * opciones no se dibuja: las que no tienen registros se sacan con `opcionesConRegistros`.
 */
export function FiltroPestanas<T extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
}: {
  opciones: Array<OpcionFiltro<T>>;
  valor: T;
  onCambiar: (valor: T) => void;
  etiqueta: string;
}) {
  if (opciones.length < 2) return null;
  return (
    <div role="tablist" aria-label={etiqueta} className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] max-sm:hidden sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
      {opciones.map((o) => (
        <button
          key={o.id}
          role="tab"
          type="button"
          aria-selected={valor === o.id}
          onClick={() => onCambiar(o.id)}
          className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-fk px-3 text-sm whitespace-nowrap transition-colors ${
            valor === o.id ? 'bg-fk-niebla font-semibold text-fk-fiordo' : 'font-medium text-fk-gris-texto hover:bg-fk-niebla/60 hover:text-fk-grafito'
          }`}
        >
          <o.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          {o.texto}
        </button>
      ))}
    </div>
  );
}

export type OpcionMenu = { texto: string; icono: LucideIcon; onClick: () => void; peligro?: boolean };

/**
 * Botón "⋯" con las acciones que no son del día a día (editar datos, eliminar…), para que el
 * encabezado no se llene de botones. Se cierra al elegir, con Escape o tocando afuera.
 */
export function MenuAcciones({ opciones, etiqueta = 'Más opciones' }: { opciones: OpcionMenu[]; etiqueta?: string }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAbierto(false);
    const escape = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [abierto]);
  if (opciones.length === 0) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={etiqueta}
        data-tooltip={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
        className={`${claseBoton('terciario')} w-full px-3`}
      >
        <Ellipsis className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      </button>
      {abierto && (
        <div role="menu" className="absolute right-0 z-30 mt-1 min-w-56 rounded-fk border border-fk-borde bg-fk-blanco py-1 shadow-fk-modal">
          {opciones.map((o) => (
            <button
              key={o.texto}
              type="button"
              role="menuitem"
              onClick={() => {
                setAbierto(false);
                o.onClick();
              }}
              className={`flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-medium transition-colors hover:bg-fk-niebla ${
                o.peligro ? 'text-fk-error-texto' : 'text-fk-grafito'
              }`}
            >
              <o.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
              {o.texto}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Elegir una opción de una lista corta, cada una con su ícono (lo que un `<select>` no puede mostrar).
 * Se cierra al elegir, con Escape o tocando afuera.
 */
export function Desplegable<T extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
  className = '',
}: {
  opciones: Array<{ id: T; texto: string; icono: LucideIcon }>;
  valor: T;
  onCambiar: (valor: T) => void;
  etiqueta: string;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAbierto(false);
    const escape = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [abierto]);
  const elegida = opciones.find((o) => o.id === valor) ?? opciones[0];
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={`${etiqueta}: ${elegida.texto}`}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
        className={`${claseBoton('terciario')} w-full justify-between`}
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <elegida.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="truncate">{elegida.texto}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${abierto ? 'rotate-180' : ''}`} strokeWidth={1.75} aria-hidden />
      </button>
      {abierto && (
        <div role="listbox" aria-label={etiqueta} className="absolute left-0 z-30 mt-1 w-full min-w-56 rounded-fk border border-fk-borde bg-fk-blanco py-1 shadow-fk-modal">
          {opciones.map((o) => (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={o.id === valor}
              onClick={() => {
                setAbierto(false);
                onCambiar(o.id);
              }}
              className={`flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm transition-colors hover:bg-fk-niebla ${
                o.id === valor ? 'bg-fk-niebla/60 font-semibold text-fk-fiordo' : 'font-medium text-fk-grafito'
              }`}
            >
              <o.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
              {o.texto}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export type FiltroAplicado = { id: string; titulo: string; valor: string; quitar: () => void };

/**
 * Un badge por filtro aplicado ("Herman Alexis Nahuel ✕"; el nombre del filtro va en el tooltip) y,
 * al final, "Limpiar filtros". Sin filtros no ocupa lugar.
 */
export function FiltrosAplicados({ filtros, onLimpiar }: { filtros: FiltroAplicado[]; onLimpiar: () => void }) {
  if (filtros.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Filtros aplicados">
      {filtros.map((f) => (
        <span
          key={f.id}
          className="inline-flex max-w-full items-center gap-1 rounded-fk-badge border border-fk-terracota-texto/30 bg-fk-terracota-texto/[0.06] py-1 pr-1 pl-3 text-xs text-fk-grafito"
        >
          <span className="truncate">
            <span className="text-fk-gris-texto">{f.titulo}:</span> <span className="font-medium">{f.valor}</span>
          </span>
          <button
            type="button"
            onClick={f.quitar}
            aria-label={`Quitar filtro: ${f.titulo} ${f.valor}`}
            data-tooltip="Quitar filtro"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-fk-gris-texto transition-colors hover:bg-fk-terracota-texto hover:text-fk-blanco"
          >
            <X className="h-3 w-3" strokeWidth={2.5} aria-hidden />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onLimpiar}
        className="inline-flex h-7 shrink-0 items-center gap-1 px-2 text-xs text-fk-gris-texto underline-offset-4 transition-colors hover:text-fk-fiordo hover:underline"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
        Limpiar filtros
      </button>
    </div>
  );
}

/** Ruta de navegación: los ítems con `a` son links; el último es la página actual. */
export function Migas({ items }: { items: Array<{ texto: ReactNode; a?: string }> }) {
  return (
    <nav aria-label="Ruta de navegación" className="max-w-full min-w-0">
      {/* En celular las migas pasan de renglón; desde sm van en uno solo. Un nombre largo se corta con "…". */}
      <ol className="flex flex-wrap items-center gap-2 text-sm text-fk-gris-texto sm:flex-nowrap">
        {items.map((m, i) => {
          const ultima = i === items.length - 1;
          const completo = typeof m.texto === 'string' ? m.texto : undefined;
          // Se achica el nombre largo (un cliente, una obra) y no las migas cortas como "Clientes".
          const largo = (completo?.length ?? 0) > 24;
          return (
            <li key={i} className={`flex max-w-full min-w-0 items-center gap-2 ${largo ? '' : 'sm:shrink-0'}`}>
              {m.a && !ultima ? (
                <Link to={m.a} data-tooltip={largo ? completo : undefined} className="truncate font-medium underline-offset-2 hover:text-fk-fiordo hover:underline">
                  {m.texto}
                </Link>
              ) : (
                <span aria-current={ultima ? 'page' : undefined} data-tooltip={largo ? completo : undefined} className={`truncate ${ultima ? 'text-base font-semibold text-fk-fiordo tabular-nums' : ''}`}>
                  {m.texto}
                </span>
              )}
              {!ultima && <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Id del lugar en la barra superior (AppLayout) donde se muestran las migas de la página. */
export const ID_BARRA_MIGAS = 'fk-barra-migas';

/** Las migas van en la barra superior; si la página no está dentro del AppLayout, quedan arriba del título. */
function MigasEnBarra({ items, extra }: { items: Array<{ texto: ReactNode; a?: string }>; extra?: ReactNode }) {
  // undefined: todavía no se buscó el destino (no se pinta nada, para no saltar de lugar).
  const [destino, setDestino] = useState<HTMLElement | null | undefined>(undefined);
  useEffect(() => setDestino(document.getElementById(ID_BARRA_MIGAS)), []);
  if (destino === undefined) return null;
  const contenido = (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 sm:flex-nowrap">
      <Migas items={items} />
      {extra && <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">{extra}</div>}
    </div>
  );
  return destino ? createPortal(contenido, destino) : contenido;
}

/** Título de página con migas, descripción y acciones opcionales. */
export function EncabezadoPagina({
  titulo,
  migas,
  descripcion,
  acciones,
  junto,
  tituloEnBarra,
  inicio,
}: {
  titulo: ReactNode;
  migas?: Array<{ texto: ReactNode; a?: string }>;
  descripcion?: ReactNode;
  acciones?: ReactNode;
  /** Con `tituloEnBarra`: acciones a la izquierda, en la misma fila que `acciones` (ej.: cambios de estado). */
  inicio?: ReactNode;
  /** Algo chico al lado del título (número, badge de estado). */
  junto?: ReactNode;
  /**
   * La última miga ya dice qué es la página (ej. "Factura C 00002-00000002"): el título no se repite
   * en la página (queda solo para lectores de pantalla) y `junto` va en la barra, al lado de las migas.
   */
  tituloEnBarra?: boolean;
}) {
  if (tituloEnBarra) {
    return (
      <header className={descripcion || acciones || inicio ? 'flex flex-wrap items-center justify-between gap-4' : 'contents'}>
        {/* Sin migas (página de primer nivel), el título solo es la "miga". */}
        <MigasEnBarra items={migas ?? [{ texto: titulo }]} extra={junto} />
        <h1 className="sr-only">{titulo}</h1>
        {descripcion && <p className="max-w-[var(--fk-ancho-formulario)] text-fk-gris-texto">{descripcion}</p>}
        {/* Ocupa el espacio libre y se achica: un texto largo (un aviso) se parte en renglones en vez de empujar las acciones abajo. */}
        {/* En celular los botones se reparten el ancho (cada fila llena); desde sm, a su tamaño. */}
        {inicio && <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 max-sm:basis-full max-sm:[&>*]:grow">{inicio}</div>}
        {acciones && <div className="ml-auto flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:grow">{acciones}</div>}
      </header>
    );
  }
  return (
    <header className="space-y-2">
      {migas && <MigasEnBarra items={migas} />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="fk-titulo">{titulo}</h1>
          {junto}
        </div>
        {acciones && <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:grow">{acciones}</div>}
      </div>
      {descripcion && <p className="max-w-[var(--fk-ancho-formulario)] text-fk-gris-texto">{descripcion}</p>}
    </header>
  );
}

export function Tarjeta({
  titulo,
  etiqueta,
  filtros,
  acciones,
  children,
  className = '',
}: {
  titulo?: ReactNode;
  /** Nombre de una tarjeta sin título a la vista: lo usan los lectores de pantalla y las guías. */
  etiqueta?: string;
  /** Buscador y filtros: al lado del título; en celular, en su propio renglón debajo. */
  filtros?: ReactNode;
  acciones?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section data-tarjeta={id} aria-label={etiqueta} className={`relative min-w-0 rounded-fk border border-fk-borde bg-fk-blanco ${className}`}>
      {(titulo || acciones) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-fk-borde px-4 py-4 sm:px-6">
          {titulo && (
            <div className="flex min-w-0 items-center gap-1">
              <h2 className="fk-subtitulo min-w-0">{titulo}</h2>
              <AyudaTarjeta id={id} lugar="titulo" />
            </div>
          )}
          {filtros && <div className="flex min-w-0 items-center gap-4 empty:hidden max-sm:order-last max-sm:w-full sm:ml-3 sm:flex-1">{filtros}</div>}
          {acciones}
        </header>
      )}
      {!titulo && <AyudaTarjeta id={id} />}
      <div className="px-4 py-5 sm:px-6 sm:py-6">{children}</div>
    </section>
  );
}

/**
 * Título de columna que ordena al hacer click (1ro ascendente, 2do descendente). La columna activa lleva la
 * flecha en terracota y una ✕ para quitar el orden; las demás, las dos flechas tenues.
 */
export function TituloOrdenable({ titulo, orden }: { titulo: string; orden: OrdenColumna }) {
  const Flecha = orden.dir === 'desc' ? ArrowDown : orden.dir === 'asc' ? ArrowUp : ArrowUpDown;
  // El tooltip describe lo que hace el próximo click.
  const siguiente = etiquetaDirOrden(orden.tipo ?? 'texto', orden.dir === 'asc' ? 'desc' : 'asc');
  const texto = `Ordenar por ${titulo.toLowerCase()} (${siguiente})`;
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={orden.onClick}
        data-tooltip={texto}
        aria-label={texto}
        className="group inline-flex items-center gap-1 uppercase hover:text-fk-fiordo"
      >
        <span>{titulo}</span>
        <Flecha
          className={`h-3.5 w-3.5 shrink-0 ${orden.dir ? 'text-fk-terracota-texto' : 'text-fk-gris-texto/30 group-hover:text-fk-gris-texto/70'}`}
          strokeWidth={2}
          aria-hidden
        />
      </button>
      {orden.dir && orden.onClear && (
        <button
          type="button"
          onClick={orden.onClear}
          data-tooltip={`Quitar orden: ${titulo.toLowerCase()}`}
          aria-label={`Quitar orden: ${titulo.toLowerCase()}`}
          className="rounded p-0.5 text-fk-gris-texto transition-colors hover:bg-fk-niebla hover:text-fk-terracota-texto"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
        </button>
      )}
    </span>
  );
}

/** Contenedor de tabla dentro de una Tarjeta: llega a los bordes y scrollea en horizontal en pantallas chicas. */
/**
 * Fila de acciones al pie de un formulario largo (Cancelar, Guardar…). En celular queda fija abajo
 * mientras se scrollea, para que Guardar esté siempre a mano (`.fk-barra-acciones` en index.css); desde
 * sm es la fila de siempre, alineada a la derecha.
 */
export function BarraAcciones({ children }: { children: ReactNode }) {
  return <div className="fk-barra-acciones flex flex-wrap items-center justify-end gap-2">{children}</div>;
}

/**
 * Lugar de cada columna en la tarjeta de celular (`.fk-tabla-movil` en index.css):
 * - `titulo`: arriba a la izquierda, en negrita.
 * - `monto`: arriba a la derecha (el importe principal).
 * - `linea`: renglón de abajo del título, sin nombre de columna, separadas por "·" (cortadas con "…").
 * - `texto`: texto largo (detalle, observaciones), debajo del título y a todo el ancho, sin cortar.
 * - `estado`: badge, en el renglón de abajo de todo.
 * - `meta`: dato chico sin nombre (fecha, cantidad), junto al estado.
 * - `detalle`: dato chico con el nombre de su columna adelante ("Saldo $ 1.000"), junto al estado.
 * - `acciones`: botones, abajo a la derecha.
 * - `oculto`: no se muestra en celular.
 */
export type LugarMovil = 'titulo' | 'monto' | 'linea' | 'texto' | 'estado' | 'meta' | 'detalle' | 'acciones' | 'oculto';

/** Lo menos que puede quedar una columna de nombres largos al achicarla para que la tabla entre (6rem). */
const TOPE_MINIMO_LARGO = 96;

/**
 * Contenedor de `<table className="fk-tabla">`: la tabla va de borde a borde de la tarjeta.
 * En celular (< 640 px) cada fila se muestra como una tarjeta compacta (`.fk-tabla-movil` en index.css):
 * título e importe arriba, una línea con el resto de los datos, y estado, datos chicos y acciones al pie.
 * El lugar de cada columna se elige con `data-movil` en su `<th>` (ver `LugarMovil`); sin eso se deduce:
 * la primera columna es el título, la última de importes (`fk-num`) es el monto y las demás de importes van
 * con su nombre, una celda con badge es el estado, la columna sin título (o "Acciones") son las acciones y
 * el resto va en la línea. Los nombres de columna salen solos del `<thead>` (`data-etiqueta`).
 * Un nombre largo en el título o la línea se corta con "…" (entero en el tooltip); si la columna es un texto
 * que hay que leer completo (la descripción de un ítem), su `<th>` lleva `data-completo`.
 * `movil="scroll"` deja la tabla tal cual, con scroll horizontal (para grillas que no se leen como tarjeta).
 */
export function ContenedorTabla({ children, movil = 'tarjetas' }: { children: ReactNode; movil?: 'tarjetas' | 'scroll' }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const raiz = ref.current;
    if (!raiz || movil !== 'tarjetas') return;
    const marcar = (celda: Element, atributo: string, valor: string) => {
      if (celda.getAttribute(atributo) !== valor) celda.setAttribute(atributo, valor);
    };
    const etiquetar = () => {
      raiz.querySelectorAll('table.fk-tabla').forEach((tabla) => {
        const encabezados = Array.from(tabla.querySelectorAll('thead th'));
        // La columna "Acciones" no lleva etiqueta en la tarjeta: los botones se entienden solos.
        // `data-etiqueta-movil` en el <th> da un nombre más corto para la tarjeta ("Vence").
        const titulos = encabezados.map((th) => {
          const texto = (th.getAttribute('data-etiqueta-movil') ?? th.textContent ?? '').trim();
          return texto.toLowerCase() === 'acciones' ? '' : texto;
        });
        const explicitos = encabezados.map((th) => (th.getAttribute('data-movil') as LugarMovil | null) ?? null);
        const conTitulo = explicitos.includes('titulo');
        const conMonto = explicitos.includes('monto');
        const numericas = encabezados.map((th) => th.classList.contains('fk-num'));
        const ultimaNumerica = numericas.lastIndexOf(true);
        const lugarDeducido = (indice: number, celda: Element): LugarMovil => {
          if (indice === 0 && !conTitulo) return 'titulo';
          if (!titulos[indice] && indice === encabezados.length - 1) return 'acciones';
          if (celda.querySelector('.fk-badge')) return 'estado';
          if (numericas[indice]) return indice === ultimaNumerica && !conMonto ? 'monto' : 'detalle';
          return 'linea';
        };
        tabla.querySelectorAll('tbody tr').forEach((tr) => {
          let columna = 0;
          let lineas = 0;
          let pie = false;
          for (const celda of Array.from(tr.children) as HTMLTableCellElement[]) {
            const ancho = celda.colSpan || 1;
            // Una celda que ocupa varias columnas (vacío, totales) va a todo el ancho, sin etiqueta.
            const lugar = ancho > 1 ? 'completo' : (explicitos[columna] ?? lugarDeducido(columna, celda));
            marcar(celda, 'data-etiqueta', ancho > 1 ? '' : (titulos[columna] ?? ''));
            marcar(celda, 'data-movil', lugar);
            // Un dato sin valor ("—") no ocupa lugar en la tarjeta, salvo controles (inputs, botones).
            const texto = (celda.textContent ?? '').trim();
            const vacio = (texto === '' || texto === '—') && !celda.querySelector('input, select, textarea, button, img, svg, .fk-esqueleto');
            marcar(celda, 'data-vacio', vacio && lugar !== 'titulo' && lugar !== 'completo' ? 'si' : 'no');
            if (lugar === 'linea' && !vacio) {
              // Separador "·" desde la segunda línea visible, y un peso según el largo del texto para
              // repartir el renglón: si no entra todo, cada una se corta en proporción a su largo.
              marcar(celda, 'data-separador', lineas > 0 ? 'si' : 'no');
              celda.style.setProperty('--fk-largo', String(Math.max(texto.length, 1)));
              marcar(celda, 'data-corto', texto.length <= 16 ? 'si' : 'no');
              lineas += 1;
            }
            // Nombre largo: se corta con "…" (`data-largo` en index.css) y el texto entero queda en el tooltip.
            const largo =
              (lugar === 'titulo' || lugar === 'linea') &&
              texto.length > 28 &&
              !encabezados[columna]?.hasAttribute('data-completo') &&
              !celda.querySelector('input, select, textarea');
            if (largo) {
              const partes = Array.from(celda.childNodes, (n) => (n.textContent ?? '').trim()).filter(Boolean);
              marcar(celda, 'data-tooltip', partes.join(' · '));
            } else if (celda.getAttribute('data-largo') === 'si') celda.removeAttribute('data-tooltip');
            marcar(celda, 'data-largo', largo ? 'si' : 'no');
            if ((lugar === 'estado' || lugar === 'meta' || lugar === 'detalle') && !vacio) pie = true;
            columna += ancho;
          }
          // Sin estado ni datos chicos, las acciones suben al renglón del título (no ocupan uno solo).
          marcar(tr, 'data-pie', pie ? 'si' : 'no');
        });
      });
    };
    // En escritorio los nombres largos se cortan con "…" hasta un tope (`--fk-tope-largo` en index.css).
    // Si con ese tope la tabla no entra en la tarjeta, se baja el tope de esas columnas hasta que entre:
    // así no aparece una barra de scroll horizontal por unos pocos píxeles.
    const ajustarAnchos = () => {
      raiz.style.removeProperty('--fk-tope-largo');
      if (!window.matchMedia('(min-width: 640px)').matches) return;
      for (let intento = 0; intento < 4; intento += 1) {
        const sobra = raiz.scrollWidth - raiz.clientWidth;
        if (sobra <= 0) return;
        const largas = Array.from(raiz.querySelectorAll<HTMLTableCellElement>('table.fk-tabla tbody td[data-largo="si"]'));
        const ancho = largas.reduce((maximo, celda) => Math.max(maximo, celda.offsetWidth), 0);
        // Solo achican las columnas que están en el tope; las demás ya muestran su texto entero.
        const columnas = new Set(largas.filter((celda) => celda.offsetWidth >= ancho - 1).map((celda) => celda.cellIndex)).size;
        if (!columnas) return;
        const tope = Math.max(TOPE_MINIMO_LARGO, ancho - Math.ceil(sobra / columnas));
        if (tope >= ancho) return;
        raiz.style.setProperty('--fk-tope-largo', `${tope}px`);
      }
    };
    const actualizar = () => {
      etiquetar();
      ajustarAnchos();
    };
    actualizar();
    // Solo cambios de filas y textos (no de atributos): poner la etiqueta no vuelve a disparar esto.
    const observador = new MutationObserver(actualizar);
    observador.observe(raiz, { childList: true, subtree: true, characterData: true });
    // Al cambiar el ancho (ventana, menú abierto o cerrado) se recalcula el tope. En el cuadro siguiente:
    // ajustar el tope desde el aviso cambia el alto (se va la barra) y daría un aviso en bucle.
    let anchoAnterior = raiz.clientWidth;
    let cuadro = 0;
    const tamano = new ResizeObserver(() => {
      if (raiz.clientWidth === anchoAnterior) return;
      anchoAnterior = raiz.clientWidth;
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(ajustarAnchos);
    });
    tamano.observe(raiz);
    // La tipografía llega después del primer dibujo y cambia el ancho de los textos.
    let activo = true;
    void document.fonts?.ready.then(() => activo && ajustarAnchos());
    return () => {
      activo = false;
      observador.disconnect();
      tamano.disconnect();
      cancelAnimationFrame(cuadro);
    };
  }, [movil]);
  return (
    <div ref={ref} className={`-mx-4 overflow-x-auto sm:-mx-6 ${movil === 'tarjetas' ? 'fk-tabla-movil' : ''}`}>
      {children}
    </div>
  );
}

const TONOS: Record<Tono, string> = {
  ok: 'bg-fk-ok-fondo text-fk-ok-texto',
  pendiente: 'bg-fk-pendiente-fondo text-fk-pendiente-texto',
  error: 'bg-fk-error-fondo text-fk-error-texto',
  info: 'bg-fk-info-fondo text-fk-info-texto',
};

/** Badge de estado. */
export function Etiqueta({ children, tono = 'info', tachado, className = '' }: { children: ReactNode; tono?: Tono; tachado?: boolean; className?: string }) {
  return (
    <span
      className={`fk-badge inline-flex items-center whitespace-nowrap rounded-fk-badge px-2.5 py-0.5 text-xs font-semibold ${TONOS[tono]} ${tachado ? 'line-through' : ''} ${className}`}
    >
      {children}
    </span>
  );
}

export function EtiquetaEstado({ estado, className }: { estado: Estado; className?: string }) {
  return (
    <Etiqueta tono={estado.tono} tachado={estado.tachado} className={className}>
      {estado.texto}
    </Etiqueta>
  );
}

/** Badge ámbar con matraz para lo emitido en homologación (sin validez fiscal). No muestra nada en producción. */
export function EtiquetaPrueba({
  ambiente,
  texto = 'Prueba',
  soloIcono,
  className = '',
}: {
  ambiente: string;
  texto?: string;
  /** Solo el matraz, con tooltip (grillas). */
  soloIcono?: boolean;
  className?: string;
}) {
  if (ambiente !== 'HOMOLOGACION') return null;
  const titulo = 'Emitido en el ambiente de pruebas de ARCA (homologación): sin validez fiscal.';
  if (soloIcono) {
    return (
      <span data-tooltip={titulo} aria-label="Ambiente de pruebas" role="img" className={`inline-flex shrink-0 items-center text-fk-pendiente-texto ${className}`}>
        <FlaskConical className="h-4 w-4" strokeWidth={2} aria-hidden />
      </span>
    );
  }
  return (
    <span
      data-tooltip={titulo}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-fk-badge border border-fk-pendiente-texto/30 bg-fk-pendiente-fondo px-2 py-0.5 text-xs font-semibold text-fk-pendiente-texto ${className}`}
    >
      <FlaskConical className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden />
      {texto}
    </span>
  );
}

/** Error de la API: mensaje amigable + detalle técnico desplegable. */
export function AlertaError({ error, mensaje, detalle }: { error?: unknown; mensaje?: string | null; detalle?: string | null }) {
  const [abierto, setAbierto] = useState(false);
  const texto = mensaje ?? (error instanceof ApiError || error instanceof Error ? error.message : error ? 'Ocurrió un error.' : null);
  const det = detalle ?? (error instanceof ApiError ? ((error.body as { detalle?: string } | null)?.detalle ?? null) : null);
  // Además del aviso, cada error va debajo de su campo. Al volver a enviar con el mismo error, se marca de nuevo.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const formulario = texto ? ref.current?.closest('form') : null;
    if (!texto || !formulario) return;
    const lista = !mensaje && error instanceof ApiError ? (error.body as { message?: unknown } | null)?.message : null;
    const marcar = () => marcarErrores(formulario, Array.isArray(lista) ? lista.map(String) : [texto]);
    marcar();
    const alEnviar = () => requestAnimationFrame(() => ref.current && marcar());
    formulario.addEventListener('submit', alEnviar);
    return () => formulario.removeEventListener('submit', alEnviar);
  }, [texto, mensaje, error]);
  if (!texto) return null;
  return (
    <div ref={ref} role="alert" className="rounded-fk border-l-[3px] border-fk-error-texto bg-fk-error-fondo px-4 py-3 text-sm text-fk-error-texto">
      <p>{texto}</p>
      {det && (
        <div className="mt-1">
          <button type="button" className="text-xs font-medium underline" onClick={() => setAbierto((v) => !v)}>
            {abierto ? 'Ocultar detalle técnico' : 'Ver detalle técnico'}
          </button>
          {abierto && (
            <pre className="mt-2 max-h-60 overflow-auto rounded-fk bg-fk-blanco p-2 font-mono text-xs break-all whitespace-pre-wrap text-fk-gris-texto">
              {det}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

const TONOS_AVISO = {
  ambar: 'border-fk-pendiente-texto bg-fk-pendiente-fondo',
  azul: 'border-fk-info-texto bg-fk-info-fondo',
  verde: 'border-fk-ok-texto bg-fk-ok-fondo',
};

export function Aviso({ children, tono = 'ambar' }: { children: ReactNode; tono?: keyof typeof TONOS_AVISO }) {
  return <div className={`rounded-fk border-l-[3px] px-4 py-3 text-sm text-fk-grafito ${TONOS_AVISO[tono]}`}>{children}</div>;
}

/** Adentro de un Modal, AccionesModal queda fija abajo; afuera (ej.: la ficha del cliente) es una fila común. */
const EnModal = createContext<((cerrar: () => void) => void) | null>(null);

/**
 * Botones del pie de un modal (Cancelar, Guardar…): siempre a la vista aunque el contenido se desplace.
 * Va como último hijo del formulario o del contenido del modal.
 */
export function AccionesModal({ children, className = 'justify-end' }: { children: ReactNode; className?: string }) {
  const enModal = useContext(EnModal) !== null;
  return (
    <div
      data-acciones-modal={enModal || undefined}
      className={`flex flex-wrap gap-2 ${
        enModal
          ? // El margen negativo lo lleva de borde a borde; abajo deja libre la barra de gestos del celular.
            'sticky bottom-0 z-20 -mx-4 mt-5 border-t border-fk-borde bg-fk-blanco px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 sm:pb-3'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

/** El "Cancelar" de un formulario. En un modal, si hay algo cargado, pregunta antes de cerrarlo. */
export function BotonCancelar({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const cerrarModal = useContext(EnModal);
  return (
    <Boton variante="terciario" disabled={disabled} onClick={() => (cerrarModal ? cerrarModal(onClick) : onClick())}>
      Cancelar
    </Boton>
  );
}

const ANCHOS_MODAL = { normal: 'sm:max-w-lg', grande: 'sm:max-w-3xl', amplio: 'sm:max-w-5xl' } as const;

type PropsModal = {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  /** `grande` para contenido en dos columnas (ej.: compartir); `amplio` para listas con importes (ej.: cobrar). */
  ancho?: keyof typeof ANCHOS_MODAL;
};

export function Modal({ abierto, ...props }: PropsModal & { abierto: boolean }) {
  return abierto ? <ModalAbierto {...props} /> : null;
}

function ModalAbierto({ titulo, onCerrar, children, ancho = 'normal' }: PropsModal) {
  // Si hay algo cargado sin guardar, cerrar pregunta antes.
  const cerrarConAviso = useCierreConAviso();
  const cerrar = () => void cerrarConAviso(onCerrar);
  const guia = guiaDeModal(titulo);
  // El portal saca el modal del DOM del formulario de la página, pero los eventos de React
  // siguen subiendo por el árbol de componentes: sin cortar el submit, enviar un formulario
  // del modal (ej.: alta de cliente) también enviaría el de la página que lo abrió.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-fk-grafito/40 p-0 sm:items-center sm:p-4"
      // En escritorio un clic afuera nunca cierra el modal (se pierde lo cargado sin querer): se cierra con
      // la ✕, Cancelar o su acción. En celular, tocar afuera de la hoja inferior sí la cierra.
      onMouseDown={() => {
        if (!window.matchMedia('(min-width: 640px)').matches) cerrar();
      }}
      onSubmit={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-fk-modal bg-fk-blanco shadow-fk-modal sm:max-h-[90vh] ${ANCHOS_MODAL[ancho]} sm:rounded-fk-modal`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Manija de la hoja inferior (solo celular). */}
        <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-fk-badge bg-fk-borde sm:hidden" aria-hidden />
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-fk-borde py-2 pr-2 pl-4 sm:py-3 sm:pr-3 sm:pl-6">
          <h2 className="fk-subtitulo min-w-0 flex-1 truncate">{titulo}</h2>
          {guia && (
            <button
              type="button"
              onClick={(e) => {
                const raiz = e.currentTarget.closest<HTMLElement>('[role="dialog"]');
                if (raiz) abrirGuia({ guia, raiz, sola: false });
              }}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk text-fk-gris-texto hover:bg-fk-niebla hover:text-fk-grafito"
              aria-label="¿Cómo se usa?"
              data-tooltip="¿Cómo se usa?"
            >
              <CircleHelp className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={cerrar}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk text-fk-gris-texto hover:bg-fk-niebla hover:text-fk-grafito"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </header>
        {/* Abajo deja libre la zona de la barra de gestos del celular. Con AccionesModal, el pie trae su propio espacio y
            el scroll-padding evita que tape el campo en el que se está escribiendo. */}
        <div className="min-h-0 overflow-y-auto px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] has-data-acciones-modal:scroll-pb-24 has-data-acciones-modal:pb-0 sm:px-6 sm:py-6 sm:has-data-acciones-modal:pb-0">
          <EnModal.Provider value={cerrarConAviso}>{children}</EnModal.Provider>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Ícono sutil de ayuda que abre un globito con la explicación. Para sacar texto de la pantalla y
 * dejarlo a mano para quien lo necesite. Se cierra con Escape, con un click afuera o tocándolo de nuevo.
 */
export function Ayuda({ children, etiqueta = 'Ayuda', className = '' }: { children: ReactNode; etiqueta?: string; className?: string }) {
  const [abierta, setAbierta] = useState(false);
  // Cerca de un borde (de la pantalla o del modal), el globo se abre hacia adentro para no cortarse.
  const [lado, setLado] = useState<'centro' | 'izquierda' | 'derecha'>('centro');
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();

  function alternar() {
    if (!abierta && ref.current) {
      const r = ref.current.getBoundingClientRect();
      const caja = ref.current.closest('[role="dialog"]')?.getBoundingClientRect() ?? { left: 0, right: window.innerWidth };
      const mitad = 152;
      const centro = r.left + r.width / 2;
      setLado(centro - mitad < caja.left + 8 ? 'izquierda' : centro + mitad > caja.right - 8 ? 'derecha' : 'centro');
    }
    setAbierta((v) => !v);
  }

  useEffect(() => {
    if (!abierta) return;
    function fuera(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setAbierta(false);
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') setAbierta(false);
    }
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierta]);

  return (
    <span ref={ref} className={`relative inline-flex align-middle ${className}`}>
      <button
        type="button"
        onClick={alternar}
        aria-label={etiqueta}
        aria-expanded={abierta}
        aria-controls={id}
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-fk-niebla hover:text-fk-fiordo ${
          abierta ? 'bg-fk-niebla text-fk-fiordo' : 'text-fk-gris-texto'
        }`}
      >
        <CircleHelp className="h-4 w-4" strokeWidth={1.75} aria-hidden />
      </button>
      {abierta && (
        <span
          id={id}
          role="tooltip"
          className={`absolute top-full z-40 mt-1.5 block w-72 max-w-[80vw] rounded-fk border border-fk-borde bg-fk-blanco p-3 text-left text-[13px] leading-relaxed font-normal tracking-normal normal-case text-fk-grafito shadow-fk-modal ${
            lado === 'izquierda' ? 'left-0' : lado === 'derecha' ? 'right-0' : 'left-1/2 -translate-x-1/2'
          }`}
        >
          {children}
        </span>
      )}
    </span>
  );
}

/**
 * La impresora de tickets del loader: imprime un comprobante (ícono de la marca, renglones, total y
 * sello), lo arranca y empieza otro. Estilos en index.css (`.fk-cargador*`). `desfaseMs` arranca la
 * animación en otro punto del ciclo (lo usa la esquina para seguir donde quedó el loader grande).
 */
function ImpresoraTickets({ desfaseMs = 0, className = '', ref }: { desfaseMs?: number; className?: string; ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={`fk-cargador ${className}`} style={{ '--fk-cargador-desfase': `${-desfaseMs}ms` } as CSSProperties} aria-hidden>
      <div className="fk-cargador-ranura" />
      {/* boca (recorta) › mover (se desliza, con la sombra) › papel (zigzag, quieto respecto del que se mueve) */}
      <div className="fk-cargador-boca">
        <div className="fk-cargador-mover fk-papel-sombra">
          <div className="fk-cargador-papel fk-papel-zigzag">
            <img src="/brand/faktia-icono.svg" alt="" className="fk-cargador-logo" />
            <span className="fk-cargador-linea w-[78%]" />
            <span className="fk-cargador-linea w-[56%]" />
            <span className="fk-cargador-linea w-[68%]" />
            <span className="fk-cargador-corte" />
            <span className="fk-cargador-total">
              <span className="fk-cargador-linea w-[34%]" />
              <span className="fk-cargador-linea fk-cargador-linea-total w-[30%]" />
            </span>
            <span className="fk-cargador-sello" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Loader de pantalla. Si los datos llegan antes de un ciclo completo, se muestran enseguida y el
 * loader termina su ciclo en chico en una esquina (<CargadorEsquina />, ver lib/cargador.ts).
 * Con "reducir movimiento" se ve el ticket quieto.
 */
export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  const impresora = useRef<HTMLDivElement>(null);
  useRegistroCargador(impresora);
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-4 py-12 text-center text-sm text-fk-gris-texto">
      <ImpresoraTickets ref={impresora} />
      <p>{texto}</p>
    </div>
  );
}

/**
 * El loader en chico, abajo a la derecha, terminando el ciclo que empezó en pantalla. Al aparecer vuela
 * desde donde estaba el loader grande hasta la esquina, achicándose (FLIP: solo transform). El vuelo
 * no se saltea con "reducir movimiento": es un pedido explícito.
 * Se monta una vez en main.tsx.
 */
export function CargadorEsquina() {
  const ciclo = useCargadorEsquina();
  if (!ciclo) return null;
  return <CargadorEnEsquina key={ciclo.inicio} inicio={ciclo.inicio} origen={ciclo.origen} />;
}

function CargadorEnEsquina({ inicio, origen }: { inicio: number; origen: DOMRect | null }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const impresora = useRef<HTMLDivElement>(null);
  // El desfase se fija al aparecer: después la animación CSS sigue sola.
  const [desfase] = useState(() => performance.now() - inicio);

  useLayoutEffect(() => {
    const caja = contenedor.current;
    const dibujo = impresora.current;
    if (!caja || !dibujo) return;
    // Lugar final (ya achicado) y lugar de partida: se lleva el dibujo del primero al segundo y se anima
    // la vuelta. Vuela siempre (también con "reducir movimiento", a pedido): sin origen medido, desde
    // el centro de la pantalla con el tamaño del loader grande.
    const final = dibujo.getBoundingClientRect();
    const base = caja.getBoundingClientRect();
    if (!final.width) return;
    const ancho = origen?.width ?? final.width * 2;
    const desde = origen ?? { left: (window.innerWidth - ancho) / 2, top: (window.innerHeight - final.height * 2) / 2 };
    const escala = ancho / final.width;
    caja.style.transformOrigin = `${final.left - base.left}px ${final.top - base.top}px`;
    caja.animate(
      [{ transform: `translate(${desde.left - final.left}px, ${desde.top - final.top}px) scale(${escala})` }, { transform: 'translate(0, 0) scale(1)' }],
      { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }, [origen]);

  return (
    <div ref={contenedor} role="status" aria-label="Terminando de cargar" className="pointer-events-none fixed right-4 bottom-4 z-[350] will-change-transform">
      <ImpresoraTickets ref={impresora} desfaseMs={desfase} className="fk-cargador-esquina" />
    </div>
  );
}

/** Estado vacío: ícono de la marca en gris, una frase corta y, si corresponde, la acción para salir de ahí. */
/** Lista vacía. El botón de crear va acá (`accion`) y no arriba a la vez: con la lista vacía, el de arriba se oculta. */
export function Vacio({ children, accion }: { children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 py-12 text-center">
      <img src="/brand/faktia-icono-mono.svg" alt="" className="h-10 w-10 opacity-30" />
      <p className="max-w-sm text-sm text-fk-gris-texto">{children}</p>
      {accion}
    </div>
  );
}
