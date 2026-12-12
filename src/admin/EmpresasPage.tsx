import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, CircleCheck, CircleSlash, Plus, type LucideIcon } from 'lucide-react';
import { claseBoton } from '@/components/estilos';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { AlertaError, ContenedorTabla, EncabezadoPagina, Entrada, Etiqueta, EtiquetaEstado, Tarjeta, Vacio } from '@/components/ui';
import { cuit, ESTADOS_EMPRESA, fecha, fechaHora } from '@/lib/formato';
import { useApiAdmin } from './contexto';
import type { EmpresaListado } from './tipos';

type Filtro = 'todas' | 'activas' | 'suspendidas';
const FILTROS: Array<{ id: Filtro; texto: string; icono: LucideIcon }> = [
  { id: 'todas', texto: 'Todas', icono: Building2 },
  { id: 'activas', texto: 'Activas', icono: CircleCheck },
  { id: 'suspendidas', texto: 'Suspendidas', icono: CircleSlash },
];

/** Todas las empresas de Faktia, con su estado, módulos contratados y uso. */
export function EmpresasPage() {
  const { pedir } = useApiAdmin();
  const navigate = useNavigate();
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  const q = useDeferredValue(busqueda.trim());
  const parametros = new URLSearchParams({ ...(filtro !== 'todas' ? { estado: filtro } : {}), ...(q ? { q } : {}) }).toString();
  const { data, error, isLoading } = useQuery({
    queryKey: ['admin', 'empresas', parametros],
    queryFn: () => pedir<EmpresaListado[]>(`/empresas${parametros ? `?${parametros}` : ''}`),
  });

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Empresas"
        tituloEnBarra
        acciones={
          <Link to="/admin/empresas/nueva" className={claseBoton('primario')}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            Nueva empresa
          </Link>
        }
      />
      <Tarjeta>
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <div role="tablist" aria-label="Estado" className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                role="tab"
                type="button"
                aria-selected={filtro === f.id}
                onClick={() => setFiltro(f.id)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-fk px-3 text-sm whitespace-nowrap transition-colors ${
                  filtro === f.id ? 'bg-fk-niebla font-semibold text-fk-fiordo' : 'font-medium text-fk-gris-texto hover:bg-fk-niebla/60 hover:text-fk-grafito'
                }`}
              >
                <f.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                {f.texto}
              </button>
            ))}
          </div>
          <Entrada type="search" placeholder="Buscar por nombre, razón social, CUIT o identificador" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="min-w-0 max-w-md" />
        </div>
        <AlertaError error={error} />
        {isLoading ? (
          <EsqueletoTabla columnas={8} numericas={[4, 5]} />
        ) : !data?.length ? (
          <Vacio>{q || filtro !== 'todas' ? 'No hay empresas con ese filtro.' : 'Todavía no hay empresas.'}</Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>CUIT</th>
                  <th>Estado</th>
                  <th>ARCA</th>
                  <th className="fk-num">Módulos</th>
                  <th className="fk-num">Usuarios</th>
                  <th>Último acceso</th>
                  <th>Alta</th>
                </tr>
              </thead>
              <tbody>
                {data.map((e) => (
                  <tr key={e.id} className="cursor-pointer" onClick={() => navigate(`/admin/empresas/${e.id}`)}>
                    <td>
                      <Link to={`/admin/empresas/${e.id}`} className="font-semibold text-fk-fiordo hover:underline" onClick={(ev) => ev.stopPropagation()}>
                        {e.nombreFantasia}
                      </Link>
                      <span className="block text-xs text-fk-gris-texto">{e.razonSocial ?? e.slug}</span>
                    </td>
                    <td className="tabular-nums">{e.cuit ? cuit(e.cuit) : '—'}</td>
                    <td>
                      <EtiquetaEstado estado={ESTADOS_EMPRESA[e.activo ? 'activa' : 'suspendida']} />
                    </td>
                    <td>{e.ambienteArca === 'PRODUCCION' ? <Etiqueta tono="ok">Producción</Etiqueta> : <Etiqueta tono="pendiente">Pruebas</Etiqueta>}</td>
                    <td className="fk-num">{e.modulos.length}</td>
                    <td className="fk-num">{e.usuarios}</td>
                    <td className="tabular-nums">{e.ultimoAcceso ? fechaHora(e.ultimoAcceso) : 'Nunca'}</td>
                    <td className="tabular-nums">{fecha(e.createdAt)}</td>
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
