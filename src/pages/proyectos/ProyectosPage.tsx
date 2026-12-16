import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleCheck, CircleSlash, HardHat, Layers, Plus, type LucideIcon } from 'lucide-react';
import { claseBoton } from '@/components/estilos';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { AlertaError, ContenedorTabla, FiltroPestanas, EncabezadoPagina, Entrada, EtiquetaEstado, FiltrosPlegables, Selector, SelectorBuscable, Tarjeta, Vacio } from '@/components/ui';
import { grupoOpciones, hayParaFiltrar, opcionesConRegistros } from '@/lib/filtros';
import { dinero, ESTADOS_PROYECTO, fecha } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { Cliente, EstadoProyecto, Moneda, ProyectoResumen } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

type Filtro = EstadoProyecto | 'TODOS';
const FILTROS: Array<{ id: Filtro; texto: string; icono: LucideIcon }> = [
  { id: 'EN_CURSO', texto: 'En curso', icono: HardHat },
  { id: 'FINALIZADO', texto: 'Finalizadas', icono: CircleCheck },
  { id: 'CANCELADO', texto: 'Canceladas', icono: CircleSlash },
  { id: 'TODOS', texto: 'Todas', icono: Layers },
];

/** Proyectos (para Ale, "Obras"): cuánto se acordó, cuánto entregó el cliente y cuánto falta. */
export function ProyectosPage() {
  const { pedir } = useApi();
  const navigate = useNavigate();
  const { etiqueta, etiquetaPlural, etiquetaMin } = useEmpresa();
  const [elegido, setFiltro] = useState<Filtro>('EN_CURSO');
  const [busqueda, setBusqueda] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [moneda, setMoneda] = useState<Moneda | ''>('');
  // Todos, sin filtrar: dicen qué filtros tiene sentido mostrar.
  const todos = useQuery({ queryKey: ['proyectos', ''], queryFn: () => pedir<ProyectoResumen[]>('/proyectos') });
  const conFiltros = hayParaFiltrar(todos.data?.length);
  const sinProyectos = todos.data?.length === 0;
  const { opciones, valor: filtro } = opcionesConRegistros(FILTROS, 'TODOS', elegido, todos.data, (p, id) => p.estado === id);
  const conMonedas = new Set(todos.data?.map((p) => p.moneda)).size > 1;
  const q = useDeferredValue(busqueda.trim());
  const parametros = new URLSearchParams({
    ...(filtro !== 'TODOS' ? { estado: filtro } : {}),
    ...(conFiltros && clienteId ? { clienteId } : {}),
    ...(conFiltros && moneda ? { moneda } : {}),
    ...(conFiltros && q ? { q } : {}),
  }).toString();
  const clientes = useQuery({
    queryKey: ['clientes', { q: '', inactivos: true }],
    queryFn: () => pedir<Cliente[]>('/clientes?incluirInactivos=true'),
  });
  const opcionesClientes = useMemo(() => {
    const conProyecto = new Set(todos.data?.map((p) => p.cliente.id));
    return (clientes.data ?? [])
      .filter((cl) => conProyecto.has(cl.id))
      .map((cl) => ({ value: cl.id, label: cl.activo ? cl.razonSocial : `${cl.razonSocial} (inactivo)` }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' }));
  }, [clientes.data, todos.data]);
  const conClientes = opcionesClientes.length > 1;
  const { data, error, isLoading } = useQuery({
    queryKey: ['proyectos', parametros],
    queryFn: () => pedir<ProyectoResumen[]>(`/proyectos${parametros ? `?${parametros}` : ''}`),
  });
  // Con todo "En curso", la columna no dice nada.
  const conEstado = filtro === 'TODOS' && (data ?? []).some((p) => p.estado !== 'EN_CURSO');

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={etiquetaPlural}
        tituloEnBarra
        acciones={
          !sinProyectos && (
            <Link to="/proyectos/nuevo" className={claseBoton('primario')}>
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
              Nueva {etiquetaMin}
            </Link>
          )
        }
      />
      <Tarjeta>
        {conFiltros && (
          <div className="mb-4 flex flex-wrap items-center gap-3 sm:mb-5 sm:gap-4">
            <FiltroPestanas etiqueta="Estado" opciones={opciones} valor={filtro} onCambiar={setFiltro} />
            <FiltrosPlegables
              activos={(clienteId ? 1 : 0) + (moneda ? 1 : 0)}
              grupos={[grupoOpciones('Estado', opciones, filtro, setFiltro)]}
              onLimpiar={() => {
                setClienteId('');
                setMoneda('');
              }}
              busqueda={
                <div className="sm:w-56">
                  <Entrada type="search" placeholder="Buscar" aria-label={`Buscar por ${etiquetaMin}, ubicación o cliente`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
                </div>
              }
            >
              {conClientes && (
                <div className="w-full min-w-0 sm:w-64" data-etiqueta-hoja="Cliente">
                  <SelectorBuscable
                    aria-label="Cliente"
                    value={clienteId}
                    onChange={setClienteId}
                    opciones={opcionesClientes}
                    placeholder="Todos los clientes"
                    placeholderBusqueda="Buscar cliente…"
                  />
                </div>
              )}
              {conMonedas && (
                <div className="w-full sm:w-48" data-etiqueta-hoja="Moneda">
                  <Selector aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda | '')}>
                    <option value="">Todas las monedas</option>
                    <option value="ARS">Pesos</option>
                    <option value="USD">Dólares</option>
                  </Selector>
                </div>
              )}
            </FiltrosPlegables>
          </div>
        )}
        <AlertaError error={error} />
        {isLoading || todos.isLoading ? (
          <EsqueletoTabla columnas={5} numericas={[3, 4]} />
        ) : !data?.length ? (
          <Vacio
            accion={
              sinProyectos && (
                <Link to="/proyectos/nuevo" className={claseBoton('primario')}>
                  Nueva {etiquetaMin}
                </Link>
              )
            }
          >
            {sinProyectos ? `Todavía no cargaste ninguna ${etiquetaMin}.` : `No hay ${etiquetaPlural.toLowerCase()} con ese filtro.`}
          </Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th>{etiqueta}</th>
                  <th>Cliente</th>
                  {conEstado && <th>Estado</th>}
                  <th className="fk-num" data-movil="monto">
                    Falta cobrar
                  </th>
                  <th className="fk-num" data-movil="detalle" data-etiqueta-movil="Vence">
                    Próximo vencimiento
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((p) => (
                  <tr key={p.id} className="cursor-pointer" onClick={() => navigate(`/proyectos/${p.id}`)}>
                    <td>
                      <Link to={`/proyectos/${p.id}`} className="font-semibold text-fk-fiordo hover:underline" onClick={(e) => e.stopPropagation()}>
                        {p.nombre}
                      </Link>
                      {p.ubicacion && <span className="block text-xs text-fk-gris-texto">{p.ubicacion}</span>}
                    </td>
                    <td>{p.cliente.razonSocial}</td>
                    {conEstado && (
                      <td>
                        <EtiquetaEstado estado={ESTADOS_PROYECTO[p.estado]} />
                      </td>
                    )}
                    {/* Lo acordado y lo cobrado están en el detalle: acá, lo que falta y lo vencido. */}
                    <td className="fk-num">
                      <span className="font-semibold">{dinero(p.saldos.saldo, p.moneda)}</span>
                      {Number(p.saldos.vencido) > 0 && (
                        <span className="block text-xs font-semibold text-fk-error-texto">{dinero(p.saldos.vencido, p.moneda)} vencido</span>
                      )}
                    </td>
                    <td className="fk-num">
                      {p.saldos.proximoVencimiento ? (
                        <>
                          {fecha(p.saldos.proximoVencimiento.fecha)}
                          <span className="block text-xs text-fk-gris-texto">{dinero(p.saldos.proximoVencimiento.importe, p.moneda)}</span>
                        </>
                      ) : (
                        '—'
                      )}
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
