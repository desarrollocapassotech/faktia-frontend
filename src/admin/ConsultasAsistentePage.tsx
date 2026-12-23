import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EsqueletoLista } from '@/components/Esqueletos';
import { AlertaError, Boton, EncabezadoPagina, Etiqueta, Selector, Tarjeta, Vacio } from '@/components/ui';
import { fechaHora } from '@/lib/formato';
import { useApiAdmin } from './contexto';
import type { EmpresaListado } from './tipos';

interface Consulta {
  id: string;
  empresa: string;
  pregunta: string;
  respuesta: string;
  herramienta: string | null;
  tema: string | null;
  error: boolean;
  /** Quién contestó (null en las consultas de antes de guardarlo) y cuánto costó, en dólares. */
  proveedor: 'claude' | 'gemini' | null;
  costoUsd: string | null;
  createdAt: string;
}

interface Pagina {
  consultas: Consulta[];
  hayMas: boolean;
}

/** Lo que preguntan las empresas al asistente y qué se les contestó, de lo más nuevo a lo más viejo. */
export function ConsultasAsistentePage() {
  const { pedir } = useApiAdmin();
  const [empresa, setEmpresa] = useState('');
  const empresas = useQuery({ queryKey: ['admin', 'empresas', ''], queryFn: () => pedir<EmpresaListado[]>('/empresas') });
  const consultas = useInfiniteQuery({
    queryKey: ['admin', 'consultas-asistente', empresa],
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ ...(empresa ? { empresa } : {}), ...(pageParam ? { antesDe: pageParam } : {}) }).toString();
      return pedir<Pagina>(`/consultas-asistente${p ? `?${p}` : ''}`);
    },
    getNextPageParam: (ultima) => (ultima.hayMas ? ultima.consultas.at(-1)?.createdAt : undefined),
  });
  const lista = consultas.data?.pages.flatMap((p) => p.consultas) ?? [];

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Consultas al asistente" tituloEnBarra />
      <Tarjeta
        titulo="Lo que preguntan las empresas"
        filtros={
          (empresas.data?.length ?? 0) > 1 && (
            <Selector value={empresa} onChange={(e) => setEmpresa(e.target.value)} aria-label="Empresa" className="sm:w-64">
              <option value="">Todas las empresas</option>
              {empresas.data?.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombreFantasia}
                </option>
              ))}
            </Selector>
          )
        }
      >
        {consultas.error ? (
          <AlertaError error={consultas.error} />
        ) : consultas.isPending ? (
          <EsqueletoLista filas={5} conImporte={false} />
        ) : lista.length === 0 ? (
          <Vacio>Todavía nadie le preguntó nada al asistente.</Vacio>
        ) : (
          <ul className="divide-y divide-fk-borde">
            {lista.map((c) => (
              <li key={c.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fk-gris-texto">
                  <span className="font-semibold text-fk-fiordo">{c.empresa}</span>
                  <span className="tabular-nums">{fechaHora(c.createdAt)}</span>
                  {c.error ? <Etiqueta tono="error">Falló</Etiqueta> : c.herramienta && <Etiqueta>{c.herramienta.replaceAll('_', ' ')}</Etiqueta>}
                  {c.proveedor && (
                    <span className="text-xs">
                      {c.proveedor === 'claude' ? `Claude · US$ ${Number(c.costoUsd ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}` : 'Gemini · gratis'}
                    </span>
                  )}
                </div>
                <p className="font-medium break-words text-fk-grafito">{c.pregunta}</p>
                <p className={`text-sm break-words whitespace-pre-wrap ${c.error ? 'text-fk-error-texto' : 'text-fk-gris-texto'}`}>{c.respuesta}</p>
              </li>
            ))}
          </ul>
        )}
        {consultas.hasNextPage && (
          <div className="mt-4 flex justify-center">
            <Boton variante="terciario" cargando={consultas.isFetchingNextPage} onClick={() => void consultas.fetchNextPage()}>
              Ver más
            </Boton>
          </div>
        )}
      </Tarjeta>
    </div>
  );
}
