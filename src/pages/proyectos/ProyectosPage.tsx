import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleCheck, CircleSlash, HardHat, Layers, Plus, type LucideIcon } from 'lucide-react';
import { claseBoton } from '@/components/estilos';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { AlertaError, ContenedorTabla, EncabezadoPagina, Entrada, EtiquetaEstado, FiltrosPlegables, Selector, SelectorBuscable, Tarjeta, Vacio } from '@/components/ui';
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
  const [filtro, setFiltro] = useState<Filtro>('EN_CURSO');
  const [busqueda, setBusqueda] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [moneda, setMoneda] = useState<Moneda | ''>('');
  const q = useDeferredValue(busqueda.trim());
  const parametros = new URLSearchParams({
    ...(filtro !== 'TODOS' ? { estado: filtro } : {}),
    ...(clienteId ? { clienteId } : {}),
    ...(moneda ? { moneda } : {}),
    ...(q ? { q } : {}),
  }).toString();
  const clientes = useQuery({
    queryKey: ['clientes', { q: '', inactivos: true }],
    queryFn: () => pedir<Cliente[]>('/clientes?incluirInactivos=true'),
  });
  const opcionesClientes = useMemo(
    () =>
      (clientes.data ?? [])
        .map((cl) => ({ value: cl.id, label: cl.activo ? cl.razonSocial : `${cl.razonSocial} (inactivo)` }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' })),
    [clientes.data],
  );
  const conFiltros = Boolean(q || clienteId || moneda) || filtro !== 'EN_CURSO';
  const { data, error, isLoading } = useQuery({
    queryKey: ['proyectos', parametros],
    queryFn: () => pedir<ProyectoResumen[]>(`/proyectos${parametros ? `?${parametros}` : ''}`),
  });

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={etiquetaPlural}
        tituloEnBarra
        acciones={
          <Link to="/proyectos/nuevo" className={claseBoton('primario')}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            Nueva {etiquetaMin}
          </Link>
        }
      />
      <Tarjeta>
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <div
            role="tablist"
            aria-label="Estado"
            className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {FILTROS.map((f) => (
              <button
                key={f.id}
                role="tab"
                type="button"
                aria-selected={filtro === f.id}
                onClick={() => setFiltro(f.id)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-fk px-3 text-sm whitespace-nowrap transition-colors ${
                  filtro === f.id
                    ? 'bg-fk-niebla font-semibold text-fk-fiordo'
                    : 'font-medium text-fk-gris-texto hover:bg-fk-niebla/60 hover:text-fk-grafito'
                }`}
              >
                <f.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                {f.texto}
              </button>
            ))}
          </div>
          <FiltrosPlegables
            activos={(clienteId ? 1 : 0) + (moneda ? 1 : 0)}
            busqueda={
              <div className="sm:w-56">
                <Entrada type="search" placeholder="Buscar" aria-label={`Buscar por ${etiquetaMin}, ubicación o cliente`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </div>
            }
          >
            <div className="w-full min-w-0 sm:w-64">
              <SelectorBuscable
                aria-label="Cliente"
                value={clienteId}
                onChange={setClienteId}
                opciones={opcionesClientes}
                placeholder="Todos los clientes"
                placeholderBusqueda="Buscar cliente…"
              />
            </div>
            <div className="w-full sm:w-48">
              <Selector aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda | '')}>
                <option value="">Todas las monedas</option>
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Selector>
            </div>
          </FiltrosPlegables>
        </div>
        <AlertaError error={error} />
        {isLoading ? (
          <EsqueletoTabla columnas={5} numericas={[3, 4]} />
        ) : !data?.length ? (
          <Vacio
            accion={
              <Link to="/proyectos/nuevo" className={claseBoton('terciario')}>
                Cargar una {etiquetaMin}
              </Link>
            }
          >
            {conFiltros ? `No hay ${etiquetaPlural.toLowerCase()} con ese filtro.` : `Todavía no cargaste ninguna ${etiquetaMin}.`}
          </Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th>{etiqueta}</th>
                  <th>Cliente</th>
                  {filtro === 'TODOS' && <th>Estado</th>}
                  <th className="fk-num">Falta cobrar</th>
                  <th className="fk-num">Próximo vencimiento</th>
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
                    {filtro === 'TODOS' && (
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
