import { createContext, useContext, type ReactNode } from 'react';
import { ContenedorTabla, EncabezadoPagina } from './ui';

/*
 * Esqueletos de carga: mientras llegan los datos, cada parte de la pantalla muestra la forma de lo que va
 * a aparecer (bloques niebla que laten suave, `.fk-esqueleto` en index.css). Lo que ya está listo se ve
 * enseguida y lo que falta queda en esqueleto: la carga se ve progresiva, sin saltos ni pantallas vacías.
 * Con "reducir movimiento" los bloques quedan quietos.
 *
 * Cada esqueleto copia las medidas del componente real (Tarjeta, tabla, Indicador…) para que al llegar
 * los datos no se mueva nada de lugar.
 */

// Anchos que se van alternando para que los renglones no queden todos iguales.
const ANCHOS = ['w-[72%]', 'w-[54%]', 'w-[86%]', 'w-[63%]', 'w-[45%]', 'w-[78%]'];
const ancho = (i: number) => ANCHOS[i % ANCHOS.length];

/** Un bloque gris que late. El tamaño va en `className` (alto y ancho). */
export function Esqueleto({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`fk-esqueleto block rounded-fk ${className}`} />;
}

// Dentro de una zona que ya avisa "Cargando…" no se vuelve a avisar (un solo aviso por pantalla).
const DentroDeZona = createContext(false);

/** Envuelve un esqueleto: avisa a los lectores de pantalla que esa parte está cargando. */
export function ZonaCargando({ children, texto = 'Cargando…', className = '' }: { children: ReactNode; texto?: string; className?: string }) {
  const dentro = useContext(DentroDeZona);
  if (dentro) return className ? <div className={className}>{children}</div> : <>{children}</>;
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{texto}</span>
      <DentroDeZona.Provider value>{children}</DentroDeZona.Provider>
    </div>
  );
}

/** Renglones de texto. */
export function EsqueletoTexto({ lineas = 3, className = '' }: { lineas?: number; className?: string }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: lineas }, (_, i) => (
        <Esqueleto key={i} className={`h-4 ${i === lineas - 1 && lineas > 1 ? 'w-[40%]' : ancho(i)}`} />
      ))}
    </div>
  );
}

/**
 * Filas de una tabla mientras carga, para poner dentro de la Tarjeta en lugar de `<ContenedorTabla>`.
 * Usa la misma tabla (`fk-tabla`): en celular cada fila se ve como tarjeta, igual que la real.
 * `numericas`: índices de columnas de importes (van a la derecha).
 */
export function EsqueletoTabla({
  filas = 6,
  columnas = 5,
  numericas = [],
  texto,
}: {
  filas?: number;
  columnas?: number;
  numericas?: number[];
  texto?: string;
}) {
  return (
    <ZonaCargando texto={texto}>
      <ContenedorTabla>
        <table className="fk-tabla fk-tabla-esqueleto">
          <thead>
            <tr>
              {Array.from({ length: columnas }, (_, c) => (
                <th key={c} className={numericas.includes(c) ? 'fk-num' : ''}>
                  <Esqueleto className={`h-3 w-16 ${numericas.includes(c) ? 'ml-auto' : ''}`} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: filas }, (_, f) => (
              <tr key={f}>
                {Array.from({ length: columnas }, (_, c) =>
                  c === 0 ? (
                    <td key={c}>
                      <Esqueleto className={`h-4 max-w-56 min-w-24 ${ancho(f)}`} />
                    </td>
                  ) : (
                    <td key={c} className={numericas.includes(c) ? 'fk-num' : ''}>
                      <Esqueleto className={`h-3.5 max-sm:ml-auto ${numericas.includes(c) ? 'ml-auto w-20' : `max-w-36 min-w-16 ${ancho(f + c)}`}`} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ContenedorTabla>
    </ZonaCargando>
  );
}

/** Lista con divisores (ítem con título, subtítulo e importe a la derecha), como "Para cobrar ya". */
export function EsqueletoLista({ filas = 4, conImporte = true, className = '' }: { filas?: number; conImporte?: boolean; className?: string }) {
  return (
    <ZonaCargando>
      <ul className={`divide-y divide-fk-borde ${className}`}>
        {Array.from({ length: filas }, (_, i) => (
          <li key={i} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1 space-y-2">
              <Esqueleto className={`h-4 ${ancho(i)} max-w-64`} />
              <Esqueleto className={`h-3 ${ancho(i + 3)} max-w-44`} />
            </span>
            {conImporte && <Esqueleto className="h-4 w-20 shrink-0" />}
          </li>
        ))}
      </ul>
    </ZonaCargando>
  );
}

function CajaIndicador({ angosta }: { angosta: boolean }) {
  return (
    <div className="rounded-fk border border-fk-borde bg-fk-blanco px-5 py-4">
      <Esqueleto className="h-3 w-20" />
      <Esqueleto className={`mt-3 h-6 ${angosta ? 'w-28' : 'w-36'}`} />
    </div>
  );
}

/** Números de resumen (como `Indicador` de cuenta corriente): una caja por número. */
export function EsqueletoIndicadores({ cantidad = 2, className = 'sm:grid-cols-2' }: { cantidad?: number; className?: string }) {
  return (
    <ZonaCargando className={`grid gap-4 ${className}`}>
      {Array.from({ length: cantidad }, (_, i) => (
        <CajaIndicador key={i} angosta={i % 2 === 1} />
      ))}
    </ZonaCargando>
  );
}

/** Datos de un registro (como los `<dl>` de las pantallas de detalle): nombre chico arriba, valor debajo. */
export function EsqueletoDatos({ datos = 4, className = 'sm:grid-cols-2 lg:grid-cols-4' }: { datos?: number; className?: string }) {
  return (
    <div className={`grid gap-5 ${className}`}>
      {Array.from({ length: datos }, (_, i) => (
        <div key={i} className="space-y-2">
          <Esqueleto className="h-3 w-20" />
          <Esqueleto className={`h-4 ${ancho(i)} max-w-48`} />
        </div>
      ))}
    </div>
  );
}

/** Fichas en grilla (ej.: ítems de la biblioteca de presupuestos), cada una con dos renglones. */
export function EsqueletoFichas({ cantidad = 4, className = 'lg:grid-cols-2' }: { cantidad?: number; className?: string }) {
  return (
    <ZonaCargando className={`grid gap-3 ${className}`}>
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="rounded-fk border border-fk-borde p-4">
          <EsqueletoTexto lineas={2} />
        </div>
      ))}
    </ZonaCargando>
  );
}

/** Campos de un formulario (etiqueta arriba, input debajo). */
export function EsqueletoCampos({ campos = 4, className = 'sm:grid-cols-2' }: { campos?: number; className?: string }) {
  return (
    <div className={`grid gap-5 ${className}`}>
      {Array.from({ length: campos }, (_, i) => (
        <div key={i} className="space-y-2">
          <Esqueleto className={`h-3.5 ${i % 3 === 1 ? 'w-32' : 'w-24'}`} />
          <Esqueleto className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Una card (misma forma que `Tarjeta`) con su título en esqueleto. Adentro, `children` o renglones de texto.
 * Sin `titulo`, no lleva encabezado.
 */
export function EsqueletoTarjeta({
  titulo = true,
  lineas = 3,
  children,
  className = '',
}: {
  titulo?: boolean;
  lineas?: number;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-fk border border-fk-borde bg-fk-blanco ${className}`}>
      {titulo && (
        <header className="flex items-center justify-between gap-3 border-b border-fk-borde px-4 py-4 sm:px-6">
          <Esqueleto className="h-6 w-40" />
        </header>
      )}
      <div className="px-4 py-5 sm:px-6 sm:py-6">{children ?? <EsqueletoTexto lineas={lineas} />}</div>
    </section>
  );
}

/** Encabezado de página con título visible: título y, si `acciones`, botones (en celular, a todo el ancho). */
export function EsqueletoEncabezado({ acciones = 0, junto = false }: { acciones?: number; junto?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        <Esqueleto className="h-9 w-56 max-w-[60vw]" />
        {junto && <Esqueleto className="h-6 w-20 rounded-fk-badge" />}
      </div>
      {acciones > 0 && <EsqueletoBotones cantidad={acciones} />}
    </div>
  );
}

function EsqueletoBotones({ cantidad }: { cantidad: number }) {
  return (
    <div className="ml-auto flex gap-2 max-sm:w-full">
      {Array.from({ length: cantidad }, (_, i) => (
        <Esqueleto key={i} className="h-10 w-32 max-sm:flex-1" />
      ))}
    </div>
  );
}

type Miga = { texto: string; a?: string };

/**
 * Pantalla entera mientras carga (en vez de `return <Cargando />`).
 * - Con `migas`: las migas reales van en la barra de arriba, como en la pantalla cargada, y la última
 *   (el nombre del registro) queda en esqueleto, salvo que se sepa (`actual`, ej.: "Nuevo presupuesto").
 *   Sin `migas`, un título en esqueleto.
 * - `acciones`: cuántos botones lleva el encabezado. `junto`: badge de estado al lado del título.
 * - `indicadores`: números de resumen arriba (como en obra o cuenta corriente).
 * - Contenido: `children` con la forma de la pantalla, o por defecto cards según `variante`
 *   (`detalle`: datos; `formulario`: campos).
 */
export function EsqueletoPagina({
  migas,
  actual,
  acciones = 0,
  junto = false,
  indicadores = 0,
  variante = 'detalle',
  tarjetas = 2,
  texto,
  children,
}: {
  migas?: Miga[];
  actual?: string;
  acciones?: number;
  junto?: boolean;
  indicadores?: number;
  variante?: 'detalle' | 'formulario';
  tarjetas?: number;
  texto?: string;
  children?: ReactNode;
}) {
  return (
    <ZonaCargando texto={texto} className="space-y-6">
      {migas ? (
        <EncabezadoPagina
          titulo={actual ?? 'Cargando…'}
          tituloEnBarra
          migas={[...migas, { texto: actual ?? <Esqueleto className="h-5 w-40" /> }]}
          junto={junto && <Esqueleto className="h-6 w-20 rounded-fk-badge" />}
          acciones={acciones > 0 && <EsqueletoBotones cantidad={acciones} />}
        />
      ) : (
        <EsqueletoEncabezado acciones={acciones} junto={junto} />
      )}
      {indicadores > 0 && <EsqueletoIndicadores cantidad={indicadores} className={indicadores >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} />}
      {children ?? (
        <div className={`grid gap-6 xl:items-start ${tarjetas > 1 ? 'xl:grid-cols-2' : ''}`}>
          {Array.from({ length: tarjetas }, (_, i) => (
            <EsqueletoTarjeta key={i}>
              {variante === 'detalle' ? <EsqueletoDatos datos={i === 0 ? 4 : 2} /> : <EsqueletoCampos campos={i === 0 ? 4 : 2} />}
            </EsqueletoTarjeta>
          ))}
        </div>
      )}
    </ZonaCargando>
  );
}

/**
 * Una sección de una pantalla que ya tiene su encabezado (ej.: las pestañas de Configuración): cards con
 * campos de formulario, o lo que venga en `children`.
 */
export function EsqueletoSeccion({ tarjetas = 1, campos = 4, children }: { tarjetas?: number; campos?: number; children?: ReactNode }) {
  return (
    <ZonaCargando className="space-y-6">
      {children ??
        Array.from({ length: tarjetas }, (_, i) => (
          <EsqueletoTarjeta key={i}>
            <EsqueletoCampos campos={i === 0 ? campos : 2} />
          </EsqueletoTarjeta>
        ))}
    </ZonaCargando>
  );
}
