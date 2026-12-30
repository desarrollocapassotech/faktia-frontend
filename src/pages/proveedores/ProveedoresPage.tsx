import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pencil, Plus, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { PestanasContactos } from '../clientes/PestanasContactos';
import { AlertaError, Boton, BotonIcono, ContenedorTabla, EncabezadoPagina, Entrada, Etiqueta, FiltroInactivos, Tarjeta, Vacio } from '@/components/ui';
import { hayInactivos, hayParaFiltrar } from '@/lib/filtros';
import { normalizarBusqueda } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { Proveedor } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

/** Proveedores de la empresa (con materiales o caja). Comparte la sección Contactos del menú con los clientes. */
export function ProveedoresPage() {
  const { pedir } = useApi();
  const navigate = useNavigate();
  const { tiene, esEmpleado } = useEmpresa();
  const [busqueda, setBusqueda] = useState('');
  const [verInactivos, setVerInactivos] = useState(false);
  // El backend devuelve la lista entera: se filtra acá.
  const { data, error } = useQuery({ queryKey: ['proveedores', 'todos'], queryFn: () => pedir<Proveedor[]>('/proveedores?inactivos=true') });
  const conBusqueda = hayParaFiltrar(data?.length);
  const conInactivos = hayInactivos(data);
  const sinProveedores = data?.length === 0;
  const q = conBusqueda ? normalizarBusqueda(busqueda.trim()) : '';
  const visibles = useMemo(
    () => (data ?? []).filter((p) => (p.activo || verInactivos) && (!q || [p.nombre, p.contacto, p.cuit, p.telefono, p.email].some((v) => v && normalizarBusqueda(v).includes(q)))),
    [data, q, verInactivos],
  );
  return (
    <div className="space-y-8">
      <EncabezadoPagina titulo="Contactos" tituloEnBarra />
      <PestanasContactos />
      <Tarjeta>
        {!sinProveedores && (
          <div className="mb-5 flex flex-wrap items-center gap-4">
            {conBusqueda && (
              <Entrada type="search" placeholder="Buscar por nombre o contacto" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="max-w-sm max-sm:min-w-0 max-sm:flex-1" />
            )}
            {conInactivos && <FiltroInactivos activo={verInactivos} onCambiar={setVerInactivos} />}
            <Boton className="ml-auto" onClick={() => navigate('/proveedores/nuevo')}>
              <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              Nuevo proveedor
            </Boton>
          </div>
        )}
        {error ? (
          <AlertaError error={error} />
        ) : !data ? (
          <EsqueletoTabla columnas={5} />
        ) : visibles.length === 0 ? (
          !sinProveedores ? (
            <Vacio>{q ? 'No hay proveedores que coincidan con la búsqueda.' : 'No hay proveedores activos.'}</Vacio>
          ) : (
            <Vacio accion={<Boton onClick={() => navigate('/proveedores/nuevo')}>Nuevo proveedor</Boton>}>Todavía no cargaste proveedores.</Vacio>
          )
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Contacto</th>
                  <th>Teléfono</th>
                  <th>Correo electrónico</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((p) => (
                  <tr key={p.id} onClick={() => navigate(`/proveedores/${p.id}/editar`)} data-tooltip="Click para ver o cambiar sus datos" className="cursor-pointer transition-colors hover:bg-fk-niebla/50">
                    <td>
                      <Link to={`/proveedores/${p.id}/editar`} onClick={(e) => e.stopPropagation()} className="font-medium text-fk-fiordo underline-offset-2 hover:underline">
                        {p.nombre}
                      </Link>
                      {!p.activo && <Etiqueta className="ml-2">Inactivo</Etiqueta>}
                    </td>
                    <td>{p.contacto || '—'}</td>
                    <td className="tabular-nums">{p.telefono || '—'}</td>
                    <td>{p.email || '—'}</td>
                    <td className="py-1" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        {tiene('cuenta-corriente') && !esEmpleado && <BotonIcono etiqueta="Cuenta corriente" icono={Wallet} onClick={() => navigate(`/cuenta-corriente/proveedores/${p.id}`)} />}
                        <BotonIcono etiqueta="Editar proveedor" icono={Pencil} onClick={() => navigate(`/proveedores/${p.id}/editar`)} />
                      </div>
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
