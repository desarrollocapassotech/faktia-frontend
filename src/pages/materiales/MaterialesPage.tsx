import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardList, Package, Pencil, Plus } from 'lucide-react';
import { claseBoton } from '@/components/estilos';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { AlertaError, Boton, BotonIcono, ContenedorTabla, EncabezadoPagina, Entrada, Etiqueta, Tarjeta, Vacio, FiltroInactivos } from '@/components/ui';
import { hayInactivos, hayParaFiltrar } from '@/lib/filtros';
import { dinero, fecha, fechaHora, saldosTexto } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { ListadoResumen, Material } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { FotoMaterial } from './FotoMaterial';
import { MaterialModal } from './MaterialModal';

const PESTANAS = [
  { id: 'listados', texto: 'Listados', icono: ClipboardList },
  { id: 'catalogo', texto: 'Catálogo', icono: Package },
] as const;
type Pestana = (typeof PESTANAS)[number]['id'];

/** Materiales: listados por obra y catálogo con costo y venta. */
export function MaterialesPage() {
  const [params, setParams] = useSearchParams();
  const p = params.get('tab');
  const pestana: Pestana = PESTANAS.some((x) => x.id === p) ? (p as Pestana) : 'listados';
  // Proveedores era una pestaña de acá: los links viejos siguen andando.
  if (p === 'proveedores') return <Navigate to="/proveedores" replace />;
  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Materiales" tituloEnBarra />
      <div role="tablist" aria-label="Materiales" className="flex gap-1 overflow-x-auto border-b border-fk-borde [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {PESTANAS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={pestana === x.id}
            onClick={() => setParams(x.id === 'listados' ? {} : { tab: x.id }, { replace: true })}
            className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm whitespace-nowrap ${
              pestana === x.id ? 'border-fk-fiordo font-semibold text-fk-fiordo' : 'border-transparent font-medium text-fk-gris-texto hover:text-fk-grafito'
            }`}
          >
            <x.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {x.texto}
          </button>
        ))}
      </div>
      {pestana === 'listados' && <Listados />}
      {pestana === 'catalogo' && <Catalogo />}
    </div>
  );
}

function Listados() {
  const { pedir } = useApi();
  const navigate = useNavigate();
  const { etiqueta } = useEmpresa();
  const [busqueda, setBusqueda] = useState('');
  // Todos, sin filtrar: con pocos no hace falta buscar.
  const todos = useQuery({ queryKey: ['listados', ''], queryFn: () => pedir<ListadoResumen[]>('/listados-materiales') });
  const conBusqueda = hayParaFiltrar(todos.data?.length);
  const sinListados = todos.data?.length === 0;
  const busquedaDiferida = useDeferredValue(busqueda.trim());
  const q = conBusqueda ? busquedaDiferida : '';
  const { data, error } = useQuery({ queryKey: ['listados', q], queryFn: () => pedir<ListadoResumen[]>(`/listados-materiales${q ? `?q=${encodeURIComponent(q)}` : ''}`) });
  return (
    <Tarjeta
      titulo="Listados"
      filtros={conBusqueda && <Entrada type="search" placeholder="Buscar por título o destino" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="sm:max-w-sm" />}
      acciones={
        !sinListados && (
          <Link to="/materiales/listados/nuevo" className={claseBoton('terciario')}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            Nuevo listado
          </Link>
        )
      }
    >
      <AlertaError error={error} />
      {!data || todos.isPending ? (
        <EsqueletoTabla columnas={6} numericas={[4, 5]} />
      ) : data.length === 0 ? (
        <Vacio
          accion={
            sinListados && (
              <Link to="/materiales/listados/nuevo" className={claseBoton('primario')}>
                Nuevo listado
              </Link>
            )
          }
        >
          {sinListados ? 'Todavía no hay listados de materiales.' : 'No hay listados que coincidan con la búsqueda.'}
        </Vacio>
      ) : (
        <ContenedorTabla>
          <table className="fk-tabla">
            <thead>
              <tr>
                <th data-movil="meta">Fecha</th>
                <th data-movil="titulo">Título</th>
                <th>{etiqueta}</th>
                <th>Para</th>
                <th className="fk-num">Renglones</th>
                <th className="fk-num">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.map((l) => (
                <tr key={l.id} className="cursor-pointer" onClick={() => navigate(`/materiales/listados/${l.id}`)}>
                  <td className="tabular-nums">{fecha(l.fecha)}</td>
                  <td>
                    <Link to={`/materiales/listados/${l.id}`} className="font-semibold text-fk-fiordo hover:underline" onClick={(e) => e.stopPropagation()}>
                      {l.titulo}
                    </Link>
                  </td>
                  <td>{l.proyecto?.nombre ?? '—'}</td>
                  <td>{l.proveedor?.nombre ?? l.cliente?.razonSocial ?? '—'}</td>
                  <td className="fk-num">{l.renglones}</td>
                  <td className="fk-num">{l.precios === 'NINGUNO' ? 'Sin precios' : saldosTexto(l.totales)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ContenedorTabla>
      )}
    </Tarjeta>
  );
}

function Catalogo() {
  const { pedir } = useApi();
  const [busqueda, setBusqueda] = useState('');
  const [verInactivos, setVerInactivos] = useState(false);
  const [editando, setEditando] = useState<Material | 'nuevo' | null>(null);
  // Todos, sin filtrar: dicen qué filtros tiene sentido mostrar.
  const todos = useQuery({ queryKey: ['materiales', 'inactivos=true'], queryFn: () => pedir<Material[]>('/materiales?inactivos=true') });
  const conBusqueda = hayParaFiltrar(todos.data?.length);
  const conInactivos = hayInactivos(todos.data);
  const sinMateriales = todos.data?.length === 0;
  const busquedaDiferida = useDeferredValue(busqueda.trim());
  const q = conBusqueda ? busquedaDiferida : '';
  const inactivos = conInactivos && verInactivos;
  const parametros = new URLSearchParams({ ...(q ? { q } : {}), ...(inactivos ? { inactivos: 'true' } : {}) }).toString();
  const { data, error } = useQuery({ queryKey: ['materiales', parametros], queryFn: () => pedir<Material[]>(`/materiales?${parametros}`) });
  return (
    <Tarjeta
      titulo="Catálogo"
      filtros={
        <>
          {conBusqueda && (
            <Entrada type="search" placeholder="Buscar por nombre o categoría" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="max-w-sm max-sm:min-w-0 max-sm:flex-1" />
          )}
          {conInactivos && <FiltroInactivos activo={inactivos} onCambiar={setVerInactivos} />}
        </>
      }
      acciones={
        !sinMateriales && (
          <Boton variante="terciario" onClick={() => setEditando('nuevo')}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            Nuevo material
          </Boton>
        )
      }
    >
      <AlertaError error={error} />
      {!data || todos.isPending ? (
        <EsqueletoTabla columnas={7} numericas={[3, 4]} />
      ) : data.length === 0 ? (
        <Vacio accion={sinMateriales && <Boton onClick={() => setEditando('nuevo')}>Nuevo material</Boton>}>
          {sinMateriales ? 'Todavía no hay materiales en el catálogo.' : q ? 'No hay materiales que coincidan con la búsqueda.' : 'No hay materiales activos.'}
        </Vacio>
      ) : (
        <ContenedorTabla>
          <table className="fk-tabla">
            <thead>
              <tr>
                <th>Material</th>
                <th>Unidad</th>
                <th>Proveedor habitual</th>
                <th className="fk-num">Costo</th>
                <th className="fk-num">Venta</th>
                <th data-movil="meta">Actualizado</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {data.map((m) => (
                <tr key={m.id} className={m.activo ? '' : 'text-fk-gris-texto'}>
                  <td>
                    <div className="flex items-center gap-3">
                      <FotoMaterial material={m} />
                      <div className="min-w-0">
                        <span className="font-medium">{m.nombre}</span>
                        {m.categoria && <span className="block text-xs text-fk-gris-texto">{m.categoria}</span>}
                        {!m.activo && <Etiqueta tono="info">Inactivo</Etiqueta>}
                      </div>
                    </div>
                  </td>
                  <td>{m.unidad}</td>
                  <td>{m.proveedor?.nombre ?? '—'}</td>
                  <td className="fk-num">{m.precioCosto ? dinero(m.precioCosto, m.monedaCosto) : '—'}</td>
                  <td className="fk-num">{m.precioVenta ? dinero(m.precioVenta, m.monedaVenta) : '—'}</td>
                  <td className="text-xs text-fk-gris-texto tabular-nums">{m.preciosActualizadosEn ? fechaHora(m.preciosActualizadosEn).slice(0, 10) : '—'}</td>
                  <td className="text-right">
                    <BotonIcono etiqueta="Editar" icono={Pencil} onClick={() => setEditando(m)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ContenedorTabla>
      )}
      {editando && <MaterialModal material={editando === 'nuevo' ? null : editando} onCerrar={() => setEditando(null)} />}
    </Tarjeta>
  );
}
