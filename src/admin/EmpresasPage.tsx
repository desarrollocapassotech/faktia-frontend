import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, CircleCheck, CircleSlash, Plus, type LucideIcon } from 'lucide-react';
import { claseBoton } from '@/components/estilos';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { AlertaError, ContenedorTabla, FiltroPestanas, FiltrosMovil, EncabezadoPagina, Entrada, Etiqueta, EtiquetaEstado, Tarjeta, Vacio } from '@/components/ui';
import { grupoOpciones, hayParaFiltrar, opcionesConRegistros } from '@/lib/filtros';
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
  const [elegido, setFiltro] = useState<Filtro>('todas');
  const [busqueda, setBusqueda] = useState('');
  // Todas, sin filtrar: dicen qué filtros tiene sentido mostrar.
  const todas = useQuery({ queryKey: ['admin', 'empresas', ''], queryFn: () => pedir<EmpresaListado[]>('/empresas') });
  const conFiltros = hayParaFiltrar(todas.data?.length);
  const sinEmpresas = todas.data?.length === 0;
  const { opciones, valor: filtro } = opcionesConRegistros(FILTROS, 'todas', elegido, todas.data, (e, id) => e.activo === (id === 'activas'));
  const busquedaDiferida = useDeferredValue(busqueda.trim());
  const q = conFiltros ? busquedaDiferida : '';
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
          !sinEmpresas && (
            <Link to="/admin/empresas/nueva" className={claseBoton('primario')}>
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
              Nueva empresa
            </Link>
          )
        }
      />
      <Tarjeta>
        {conFiltros && (
          <div className="mb-5 flex flex-wrap items-center gap-4">
            <FiltroPestanas etiqueta="Estado" opciones={opciones} valor={filtro} onCambiar={setFiltro} />
            <Entrada type="search" placeholder="Buscar por nombre, razón social, CUIT o identificador" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="min-w-0 max-w-md max-sm:flex-1" />
            <FiltrosMovil grupos={[grupoOpciones('Estado', opciones, filtro, setFiltro)]} />
          </div>
        )}
        <AlertaError error={error} />
        {isLoading || todas.isLoading ? (
          <EsqueletoTabla columnas={8} numericas={[4, 5]} />
        ) : !data?.length ? (
          <Vacio
            accion={
              sinEmpresas && (
                <Link to="/admin/empresas/nueva" className={claseBoton('primario')}>
                  Nueva empresa
                </Link>
              )
            }
          >
            {sinEmpresas ? 'Todavía no hay empresas.' : 'No hay empresas con ese filtro.'}
          </Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>CUIT</th>
                  <th>Estado</th>
                  <th>ARCA</th>
                  <th className="fk-num" data-movil="detalle">
                    Módulos
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Usuarios
                  </th>
                  <th data-movil="detalle" data-etiqueta-movil="Acceso">
                    Último acceso
                  </th>
                  <th data-movil="oculto">Alta</th>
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
