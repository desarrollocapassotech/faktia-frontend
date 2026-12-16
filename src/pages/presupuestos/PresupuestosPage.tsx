import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, CircleCheck, CircleX, Clock, Eye, FilePen, FileText, Layers, Pencil, Plus, Send, type LucideIcon } from 'lucide-react';
import { claseBoton } from '@/components/estilos';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { AlertaError, BotonIcono, ContenedorTabla, FiltroPestanas, FiltrosMovil, EncabezadoPagina, Entrada, EtiquetaEstado, Tarjeta, TituloOrdenable, Vacio } from '@/components/ui';
import { grupoOpciones, hayParaFiltrar, opcionesConRegistros } from '@/lib/filtros';
import { dinero, ESTADOS_PRESUPUESTO, fecha } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import { useOrdenColumna, type OrdenDir } from '@/lib/orden';
import type { EstadoPresupuesto, PresupuestoResumen } from '@/lib/tipos';
import { toast } from '@/lib/toasts';
import { useApi } from '@/lib/useApi';

type Filtro = EstadoPresupuesto | 'TODOS';
const FILTROS: Array<{ id: Filtro; texto: string; icono: LucideIcon }> = [
  { id: 'TODOS', texto: 'Todos', icono: Layers },
  { id: 'BORRADOR', texto: 'Borradores', icono: FilePen },
  { id: 'ENVIADO', texto: 'Enviados', icono: Send },
  { id: 'ACEPTADO', texto: 'Aceptados', icono: CircleCheck },
  { id: 'RECHAZADO', texto: 'Rechazados', icono: CircleX },
  { id: 'VENCIDO', texto: 'Vencidos', icono: Clock },
];

type OrdenPresupuestos = 'numero' | 'fecha' | 'cliente' | 'trabajo' | 'lugar' | 'estado' | 'total';
const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

/** Orden por columna, en el navegador (la lista ya viene filtrada del backend). Los vacíos van al final. */
function ordenarPresupuestos(lista: PresupuestoResumen[], orden: { por: OrdenPresupuestos; dir: OrdenDir } | null) {
  if (!orden) return lista;
  const signo = orden.dir === 'asc' ? 1 : -1;
  const valor = (p: PresupuestoResumen): string | number | null => {
    switch (orden.por) {
      case 'numero':
        return p.numero;
      case 'fecha':
        return p.fecha;
      case 'cliente':
        return p.cliente.razonSocial;
      case 'trabajo':
        return p.titulo;
      case 'lugar':
        return p.lugar;
      case 'estado':
        return ESTADOS_PRESUPUESTO[p.estado].texto;
      case 'total':
        return Number(p.total);
    }
  };
  return [...lista].sort((a, b) => {
    const va = valor(a);
    const vb = valor(b);
    if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
    const comparacion = typeof va === 'number' && typeof vb === 'number' ? va - vb : collator.compare(String(va), String(vb));
    return signo * comparacion || collator.compare(b.numero, a.numero);
  });
}

/**
 * Acciones por fila: solo abrir y ver el PDF. Enviar, aceptar, rechazar y duplicar están dentro del
 * presupuesto, así la lista no se llena de botones.
 */
function AccionesFila({ presupuesto: p }: { presupuesto: PresupuestoResumen }) {
  const { verEnPestana } = useApi();
  const navigate = useNavigate();

  async function verPdf() {
    try {
      await verEnPestana(`/presupuestos/${p.id}/pdf`);
    } catch (err) {
      toast.error('No se pudo abrir el PDF.', err instanceof Error ? err.message : undefined);
    }
  }

  const borrador = p.estado === 'BORRADOR';
  return (
    <div className="flex justify-end gap-1">
      {/* En celular se abre tocando la tarjeta: queda solo el PDF. */}
      <BotonIcono etiqueta={borrador ? 'Editar' : 'Ver'} icono={borrador ? Pencil : Eye} onClick={() => navigate(`/presupuestos/${p.id}`)} className="max-sm:hidden" />
      <BotonIcono etiqueta="Ver PDF" icono={FileText} onClick={() => void verPdf()} />
    </div>
  );
}

/** Presupuestos: historial ordenado por número, con filtros por estado y búsqueda. */
export function PresupuestosPage() {
  const { pedir } = useApi();
  const { etiqueta } = useEmpresa();
  const navigate = useNavigate();
  const [elegido, setFiltro] = useState<Filtro>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  // Todos, sin filtrar: dicen qué filtros tiene sentido mostrar.
  const todos = useQuery({ queryKey: ['presupuestos', ''], queryFn: () => pedir<PresupuestoResumen[]>('/presupuestos') });
  const conFiltros = hayParaFiltrar(todos.data?.length);
  const sinPresupuestos = todos.data?.length === 0;
  const { opciones, valor: filtro } = opcionesConRegistros(FILTROS, 'TODOS', elegido, todos.data, (p, id) => p.estado === id);
  const busquedaDiferida = useDeferredValue(busqueda.trim());
  const q = conFiltros ? busquedaDiferida : '';
  const parametros = new URLSearchParams({ ...(filtro !== 'TODOS' ? { estado: filtro } : {}), ...(q ? { q } : {}) }).toString();
  const { data, error, isLoading } = useQuery({
    queryKey: ['presupuestos', parametros],
    queryFn: () => pedir<PresupuestoResumen[]>(`/presupuestos${parametros ? `?${parametros}` : ''}`),
  });
  const { orden, ordenColumna } = useOrdenColumna<OrdenPresupuestos>(undefined, { numero: 'numero', fecha: 'fecha', total: 'numero' });
  const ordenados = useMemo(() => ordenarPresupuestos(data ?? [], orden), [data, orden]);

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Presupuestos"
        tituloEnBarra
        acciones={
          <>
            <Link to="/presupuestos/biblioteca" className={claseBoton('terciario')}>
              <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              Biblioteca
            </Link>
            {!sinPresupuestos && (
              <Link to="/presupuestos/nuevo" className={claseBoton('primario')}>
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
                Nuevo presupuesto
              </Link>
            )}
          </>
        }
      />
      <Tarjeta>
        {conFiltros && (
          <div className="mb-4 flex flex-wrap items-center gap-3 sm:mb-5 sm:gap-4">
            <FiltroPestanas etiqueta="Estado" opciones={opciones} valor={filtro} onCambiar={setFiltro} />
            <Entrada type="search" placeholder="Buscar" aria-label="Buscar por número, cliente, trabajo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="max-w-sm max-sm:min-w-0 max-sm:flex-1" />
            <FiltrosMovil grupos={[grupoOpciones('Estado', opciones, filtro, setFiltro)]} />
          </div>
        )}
        <AlertaError error={error} />
        {isLoading || todos.isLoading ? (
          <EsqueletoTabla columnas={7} numericas={[6]} />
        ) : !data?.length ? (
          <Vacio
            accion={
              sinPresupuestos && (
                <Link to="/presupuestos/nuevo" className={claseBoton('primario')}>
                  Nuevo presupuesto
                </Link>
              )
            }
          >
            {sinPresupuestos ? 'Todavía no armaste ningún presupuesto.' : 'No hay presupuestos con ese filtro.'}
          </Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th data-movil="linea">
                    <TituloOrdenable titulo="Número" orden={ordenColumna('numero')} />
                  </th>
                  <th data-movil="meta">
                    <TituloOrdenable titulo="Fecha" orden={ordenColumna('fecha')} />
                  </th>
                  <th data-movil="titulo">
                    <TituloOrdenable titulo="Cliente" orden={ordenColumna('cliente')} />
                  </th>
                  <th data-movil="linea">
                    <TituloOrdenable titulo="Trabajo" orden={ordenColumna('trabajo')} />
                  </th>
                  <th data-movil="linea">
                    <TituloOrdenable titulo={`${etiqueta}`} orden={ordenColumna('lugar')} />
                  </th>
                  <th>
                    <TituloOrdenable titulo="Estado" orden={ordenColumna('estado')} />
                  </th>
                  <th className="fk-num">
                    <TituloOrdenable titulo="Total" orden={ordenColumna('total')} />
                  </th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {ordenados.map((p) => (
                  <tr key={p.id} className="cursor-pointer" onClick={() => navigate(`/presupuestos/${p.id}`)}>
                    <td className="tabular-nums">
                      <Link to={`/presupuestos/${p.id}`} className="font-semibold text-fk-fiordo hover:underline" onClick={(e) => e.stopPropagation()}>
                        {p.numero}
                      </Link>
                    </td>
                    <td className="tabular-nums">{fecha(p.fecha)}</td>
                    <td>{p.cliente.razonSocial}</td>
                    <td>{p.titulo ?? '—'}</td>
                    <td>{p.lugar ?? '—'}</td>
                    <td>
                      <EtiquetaEstado estado={ESTADOS_PRESUPUESTO[p.estado]} />
                    </td>
                    <td className="fk-num">{dinero(p.total, p.moneda)}</td>
                    <td className="py-1" onClick={(e) => e.stopPropagation()}>
                      <AccionesFila presupuesto={p} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ContenedorTabla>
        )}
      </Tarjeta>
    </div>
  );
}
