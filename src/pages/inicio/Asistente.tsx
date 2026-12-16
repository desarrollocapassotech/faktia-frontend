import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, ChevronRight, SendHorizontal, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { claseBoton } from '@/components/estilos';
import { Boton, BotonIcono, Entrada, Tarjeta } from '@/components/ui';
import { useEmpresa } from '@/lib/modulos';
import { useApi } from '@/lib/useApi';

interface Respuesta {
  texto: string;
  filas?: Array<{ titulo: string; detalle?: string; valor?: string; alerta?: boolean; ruta?: string }>;
  acciones?: Array<{ texto: string; ruta: string }>;
  restantes: number;
}

interface Mensaje {
  id: number;
  de: 'persona' | 'asistente';
  texto: string;
  error?: boolean;
  respuesta?: Respuesta;
}

/** La charla queda en la memoria de la pestaña: sigue ahí al volver de una pantalla y se borra al salir. */
const CLAVE_CHARLA = ['asistente', 'charla'];
const CLAVE_ESTADO = ['asistente', 'estado'];
/** Cuántas preguntas de recién se mandan para entender "¿y el de Ana?". */
const ANTERIORES = 3;
const POCAS = 5;

/** Chat del Inicio. Busca datos y prepara pantallas; nunca guarda nada. Sin configurar en el servidor, no se ve. */
export function Asistente() {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { tiene, etiquetaPluralMin } = useEmpresa();
  const [pregunta, setPregunta] = useState('');
  const lista = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const estado = useQuery({ queryKey: CLAVE_ESTADO, queryFn: () => pedir<{ disponible: boolean; restantes: number }>('/asistente'), retry: false });
  const { data: charla = [] } = useQuery<Mensaje[]>({ queryKey: CLAVE_CHARLA, queryFn: () => [], staleTime: Infinity, gcTime: Infinity });
  const sumar = (m: Omit<Mensaje, 'id'>) => queryClient.setQueryData<Mensaje[]>(CLAVE_CHARLA, (c = []) => [...c, { ...m, id: (c.at(-1)?.id ?? 0) + 1 }]);

  const preguntar = useMutation({
    // El error se ve como una respuesta más de la charla.
    meta: { error: false },
    mutationFn: ({ texto, anteriores }: { texto: string; anteriores: string[] }) => pedir<Respuesta>('/asistente/preguntar', 'POST', { pregunta: texto, anteriores }),
    onSuccess: (r) => {
      sumar({ de: 'asistente', texto: r.texto, respuesta: r });
      queryClient.setQueryData(CLAVE_ESTADO, { disponible: true, restantes: r.restantes });
    },
    onError: (e) => sumar({ de: 'asistente', texto: e.message, error: true }),
  });

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [charla.length, preguntar.isPending]);

  if (!estado.data?.disponible) return null;
  const { restantes } = estado.data;

  function enviar(texto: string) {
    const limpio = texto.trim();
    if (!limpio || preguntar.isPending) return;
    const anteriores = charla.filter((m) => m.de === 'persona').slice(-ANTERIORES).map((m) => m.texto);
    sumar({ de: 'persona', texto: limpio });
    setPregunta('');
    preguntar.mutate({ texto: limpio, anteriores });
    entrada.current?.focus();
  }

  const ejemplos = [
    ...(tiene('cuenta-corriente') ? ['¿Cuánto me deben?', '¿Qué tengo vencido?'] : []),
    ...(tiene('proyectos') ? [`¿Qué ${etiquetaPluralMin} tengo en curso?`, 'Un cliente me pagó'] : []),
    ...(tiene('cuenta-corriente') && tiene('materiales') ? ['¿Cuánto les debo a los proveedores?'] : []),
    ...(tiene('presupuestos') ? ['¿Cómo hago un presupuesto?'] : []),
  ];

  return (
    <Tarjeta
      titulo="Asistente"
      className="fk-aparecer"
      acciones={charla.length > 0 && <BotonIcono etiqueta="Borrar la charla" icono={Trash2} disabled={preguntar.isPending} onClick={() => queryClient.setQueryData(CLAVE_CHARLA, [])} />}
    >
      <div className="space-y-4">
        {charla.length === 0 ? (
          <div>
            <p className="text-fk-gris-texto">Preguntame lo que necesites o elegí un ejemplo.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {ejemplos.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => enviar(e)}
                  disabled={restantes === 0}
                  className="min-h-10 rounded-fk border border-fk-borde bg-fk-blanco px-3 py-2 text-left text-sm font-medium text-fk-fiordo transition-colors hover:border-fk-fiordo disabled:opacity-50"
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div ref={lista} role="log" aria-label="Charla con el asistente" tabIndex={0} className="max-h-[45vh] space-y-3 overflow-y-auto pr-1">
            {charla.map((m) => (
              <Burbuja key={m.id} m={m} />
            ))}
            {preguntar.isPending && (
              <div className="w-fit rounded-fk bg-fk-niebla/60 px-4 py-3" role="status">
                <span className="sr-only">Buscando la respuesta</span>
                <span className="fk-esqueleto block h-4 w-40 rounded-fk" aria-hidden />
              </div>
            )}
          </div>
        )}

        <form
          className="flex gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            enviar(pregunta);
          }}
        >
          <Entrada
            ref={entrada}
            value={pregunta}
            onChange={(e) => setPregunta(e.target.value)}
            maxLength={500}
            placeholder={restantes === 0 ? 'Se terminaron las consultas de hoy' : 'Escribí tu pregunta'}
            aria-label="Escribí tu pregunta"
            disabled={restantes === 0}
            className="min-w-0 flex-1"
            autoComplete="off"
          />
          <Boton type="submit" variante="secundario" cargando={preguntar.isPending} disabled={restantes === 0} aria-label="Preguntar">
            {!preguntar.isPending && <SendHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden />}
            <span className="max-sm:hidden">Preguntar</span>
          </Boton>
        </form>
        <p className="text-xs text-fk-gris-texto">
          Tus preguntas las interpreta Gemini, de Google: no escribas contraseñas ni datos privados.
          {restantes > 0 && restantes <= POCAS && ` ${restantes === 1 ? 'Te queda 1 consulta' : `Te quedan ${restantes} consultas`} por hoy.`}
        </p>
      </div>
    </Tarjeta>
  );
}

function Burbuja({ m }: { m: Mensaje }) {
  if (m.de === 'persona') return <p className="ml-auto w-fit max-w-[85%] rounded-fk bg-fk-fiordo px-4 py-2.5 break-words whitespace-pre-wrap text-fk-blanco">{m.texto}</p>;
  const { filas = [], acciones = [] } = m.respuesta ?? {};
  return (
    <div className={`w-fit max-w-full min-w-0 space-y-3 rounded-fk px-4 py-3 sm:max-w-[85%] ${m.error ? 'bg-fk-error-fondo text-fk-error-texto' : 'bg-fk-niebla/60'}`}>
      <p className="break-words whitespace-pre-wrap">{m.texto}</p>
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
