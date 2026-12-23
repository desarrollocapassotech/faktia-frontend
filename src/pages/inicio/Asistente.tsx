import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, ArrowUp, ChevronRight, Mic, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import { claseBoton } from '@/components/estilos';
import { BotonIcono } from '@/components/ui';
import { useEmpresa } from '@/lib/modulos';
import { useApi } from '@/lib/useApi';
import { useDictado } from './dictado';
import { CLAVE_ESTADO, useEstadoAsistente, type Atajo } from '@/lib/asistente';

interface Respuesta {
  texto: string;
  filas?: Array<{ titulo: string; detalle?: string; valor?: string; alerta?: boolean; ruta?: string }>;
  acciones?: Array<{ texto: string; ruta: string }>;
  /** De qué se habló: vuelve con la pregunta siguiente para entender "¿y eso?". */
  tema?: string;
  /** Lo escribió la IA, sin datos de la empresa: se puede mandar como contexto. */
  escritaPorIa?: boolean;
  restantes: number;
}

interface Mensaje {
  id: number;
  de: 'persona' | 'asistente';
  texto: string;
  error?: boolean;
  respuesta?: Respuesta;
}

interface Pedido {
  pregunta: string;
  anteriores: string[];
  temas: string[];
  respuestas: string[];
}

/** La charla queda en la memoria de la pestaña: sigue ahí al volver de una pantalla y se borra al salir. */
const CLAVE_CHARLA = ['asistente', 'charla'];
/** Cuántas preguntas de recién se mandan para entender "¿y el de Ana?". */
const ANTERIORES = 3;
const POCAS = 5;

/**
 * Chat del Inicio, con la forma de los chats conocidos: al empezar, la pregunta y la caja al medio;
 * después, la charla arriba y la caja abajo. Debajo de la caja, lo de todos los días (`atajos`).
 * Busca datos y prepara pantallas; nunca guarda nada.
 */
export function Asistente({ atajos }: { atajos: Atajo[] }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { tiene, etiquetaPluralMin } = useEmpresa();
  const { usuario } = useAuth();
  // Solo el nombre de pila: "¿En qué te ayudo hoy, Ana?".
  const nombre = usuario?.nombre?.trim().split(/\s+/)[0];
  const [pregunta, setPregunta] = useState('');
  const lista = useRef<HTMLDivElement>(null);
  const estado = useEstadoAsistente();
  const { data: charla = [] } = useQuery<Mensaje[]>({ queryKey: CLAVE_CHARLA, queryFn: () => [], staleTime: Infinity, gcTime: Infinity });
  const sumar = (m: Omit<Mensaje, 'id'>) => queryClient.setQueryData<Mensaje[]>(CLAVE_CHARLA, (c = []) => [...c, { ...m, id: (c.at(-1)?.id ?? 0) + 1 }]);

  const preguntar = useMutation({
    // El error se ve como una respuesta más de la charla.
    meta: { error: false },
    mutationFn: (p: Pedido) => pedir<Respuesta>('/asistente/preguntar', 'POST', p),
    onSuccess: (r) => {
      sumar({ de: 'asistente', texto: r.texto, respuesta: r });
      queryClient.setQueryData(CLAVE_ESTADO, { disponible: true, restantes: r.restantes });
    },
    onError: (e) => sumar({ de: 'asistente', texto: e.message, error: true }),
  });

  const dictado = useDictado(setPregunta, (texto) => (texto ? enviar(texto) : setPregunta('')));

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [charla.length, preguntar.isPending]);

  if (!estado.data?.disponible) return null;
  const { restantes } = estado.data;
  const ocupado = restantes === 0 || preguntar.isPending;

  function enviar(texto: string) {
    const limpio = texto.trim();
    if (!limpio || preguntar.isPending) return;
    // Cada pregunta con lo que se le contestó: el tema siempre, el texto solo si lo escribió la IA.
    const recientes = charla.flatMap((m, i) => (m.de === 'persona' ? [{ m, r: charla[i + 1]?.respuesta }] : [])).slice(-ANTERIORES);
    sumar({ de: 'persona', texto: limpio });
    setPregunta('');
    preguntar.mutate({
      pregunta: limpio,
      anteriores: recientes.map((x) => x.m.texto),
      temas: recientes.map((x) => x.r?.tema ?? ''),
      respuestas: recientes.map((x) => (x.r?.escritaPorIa ? x.r.texto : '')),
    });
  }

  const ejemplos = [
    ...(tiene('cuenta-corriente') ? ['¿Cuánto me deben?'] : []),
    ...(tiene('proyectos') ? [`¿Qué ${etiquetaPluralMin} tengo en curso?`] : []),
    ...(tiene('presupuestos') ? ['¿Cómo hago un presupuesto?'] : []),
    ...(tiene('materiales') ? ['¿Para qué sirve el catálogo?'] : []),
  ].slice(0, 3);

  return (
    // Sin título: la pantalla ya se llama Asistente. En celular, sin marco y a toda la altura, con la caja abajo.
    <section
      aria-label="Asistente"
      className="fk-aparecer max-sm:-mb-4 sm:rounded-fk sm:border sm:border-fk-borde sm:bg-fk-blanco sm:px-6 sm:py-6"
    >
      <div
        className={`mx-auto flex w-full max-w-3xl flex-col max-sm:h-[calc(100dvh-var(--fk-alto-chat))] ${charla.length === 0 ? 'sm:py-8' : ''}`}
        style={{ '--fk-alto-chat': '10.5rem' } as CSSProperties}
      >
        {charla.length > 0 && (
          <div className="-mt-2 mb-2 flex justify-end">
            <BotonIcono etiqueta="Borrar la charla" icono={Trash2} disabled={preguntar.isPending} onClick={() => queryClient.setQueryData(CLAVE_CHARLA, [])} />
          </div>
        )}
        {charla.length === 0 ? (
          <h3 className="fk-subtitulo flex items-center justify-center text-center max-sm:flex-1 sm:mb-5">{nombre ? `¿En qué te ayudo hoy, ${nombre}?` : '¿En qué te ayudo hoy?'}</h3>
        ) : (
          <div ref={lista} role="log" aria-label="Charla con el asistente" tabIndex={0} className="mb-4 min-h-0 space-y-6 overflow-y-auto [scrollbar-width:none] max-sm:flex-1 sm:max-h-[60vh] [&::-webkit-scrollbar]:hidden">
            {charla.map((m) => (
              <Burbuja key={m.id} m={m} />
            ))}
            {preguntar.isPending && (
              <div role="status">
                <span className="sr-only">Buscando la respuesta</span>
                <span className="fk-esqueleto block h-4 w-48 rounded-fk" aria-hidden />
              </div>
            )}
          </div>
        )}

        <form
          className="flex items-center gap-1 rounded-fk border max-sm:order-2 border-fk-borde bg-fk-blanco py-1.5 pr-1.5 pl-4 transition-colors focus-within:border-fk-fiordo"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            enviar(pregunta);
          }}
        >
          <input
            value={pregunta}
            onChange={(e) => setPregunta(e.target.value)}
            maxLength={500}
            placeholder={restantes === 0 ? 'Se terminaron las consultas de hoy' : dictado.escuchando ? 'Te escucho. Soltá para enviar.' : 'Preguntá lo que necesites'}
            aria-label="Escribí tu pregunta"
            disabled={restantes === 0}
            readOnly={dictado.escuchando}
            className="min-h-10 min-w-0 flex-1 bg-transparent text-fk-grafito outline-none placeholder:text-fk-gris-texto focus-visible:outline-none disabled:opacity-60"
            autoComplete="off"
          />
          {dictado.disponible && (
            <button
              type="button"
              aria-label="Mantené apretado para hablar"
              aria-pressed={dictado.escuchando}
              data-tooltip="Mantené apretado para hablar"
              disabled={ocupado}
              className={`flex h-10 w-10 shrink-0 touch-none items-center justify-center rounded-fk transition-colors select-none [-webkit-touch-callout:none] disabled:opacity-40 ${
                dictado.escuchando ? 'bg-fk-fiordo text-fk-blanco' : 'text-fk-grafito hover:bg-fk-niebla'
              }`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                dictado.empezar();
              }}
              onPointerUp={dictado.terminar}
              onPointerCancel={dictado.terminar}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  dictado.empezar();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') dictado.terminar();
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <Mic className={`h-5 w-5 ${dictado.escuchando ? 'motion-safe:animate-pulse' : ''}`} strokeWidth={1.75} aria-hidden />
            </button>
          )}
          <button
            type="submit"
            aria-label="Preguntar"
            data-tooltip="Preguntar"
            disabled={ocupado || !pregunta.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-fk bg-fk-fiordo text-fk-blanco transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          </button>
        </form>

        {atajos.length > 0 && (
          // En celular, una sola fila arriba de la caja que se desliza de costado.
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] max-sm:order-1 max-sm:mb-2 sm:mx-0 sm:mt-3 sm:flex-wrap sm:justify-center sm:px-0 [&::-webkit-scrollbar]:hidden">
            {atajos.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={a.ir}
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-fk border border-fk-borde bg-fk-blanco px-3 py-2 text-sm font-medium text-fk-fiordo transition-colors hover:border-fk-fiordo hover:bg-fk-niebla/60"
              >
                <a.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                {a.titulo}
              </button>
            ))}
          </div>
        )}
        {charla.length === 0 && ejemplos.length > 0 && (
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 text-sm text-fk-gris-texto max-sm:hidden">
            <span>Probá preguntar:</span>
            {ejemplos.map((e) => (
              <button key={e} type="button" onClick={() => enviar(e)} disabled={restantes === 0} className="min-h-10 underline-offset-4 hover:text-fk-fiordo hover:underline disabled:opacity-50">
                {e}
              </button>
            ))}
          </p>
        )}
        <p className="mt-2 text-center text-xs text-fk-gris-texto max-sm:order-3 sm:mt-3">
          Las preguntas las procesa una IA externa: no pongas contraseñas ni datos privados.
          {restantes > 0 && restantes <= POCAS && ` ${restantes === 1 ? 'Te queda 1 consulta' : `Te quedan ${restantes} consultas`} por hoy.`}
        </p>
      </div>
    </section>
  );
}

function Burbuja({ m }: { m: Mensaje }) {
  if (m.de === 'persona') return <p className="ml-auto w-fit max-w-[85%] rounded-fk bg-fk-niebla px-4 py-2.5 break-words whitespace-pre-wrap text-fk-grafito">{m.texto}</p>;
  const { filas = [], acciones = [] } = m.respuesta ?? {};
  return (
    // Como en los chats conocidos: la respuesta va suelta, sin globo.
    <div className={`min-w-0 space-y-3 ${m.error ? 'text-fk-error-texto' : 'text-fk-grafito'}`}>
      <p className="leading-relaxed break-words whitespace-pre-wrap">{m.texto}</p>
      {filas.length > 0 && (
        <ul className="divide-y divide-fk-borde rounded-fk border border-fk-borde bg-fk-blanco">
          {filas.map((f, i) => (
            <li key={i}>
              <Fila f={f} />
            </li>
          ))}
        </ul>
      )}
      {acciones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {acciones.map((a) => (
            <Link key={a.ruta} to={a.ruta} className={claseBoton('terciario')}>
              {a.texto}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Fila({ f }: { f: NonNullable<Respuesta['filas']>[number] }) {
  const contenido = (
    <>
      {/* En celular el importe va debajo del nombre: al lado, lo aprieta. */}
      <span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
        <span className="block min-w-0 flex-1">
          <span className="block font-medium break-words text-fk-fiordo">{f.titulo}</span>
          {f.detalle && <span className={`block text-sm break-words ${f.alerta ? 'text-fk-error-texto' : 'text-fk-gris-texto'}`}>{f.detalle}</span>}
        </span>
        {f.valor && <span className="block font-semibold tabular-nums sm:text-right">{f.valor}</span>}
      </span>
      {f.ruta && <ChevronRight className="h-4 w-4 shrink-0 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />}
    </>
  );
  const clase = 'flex min-h-12 items-center gap-4 px-4 py-2.5';
  return f.ruta ? (
    <Link to={f.ruta} className={`${clase} transition-colors hover:bg-fk-niebla/50`}>
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}
