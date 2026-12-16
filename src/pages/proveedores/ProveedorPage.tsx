import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { EsqueletoCampos, EsqueletoSeccion, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AlertaError, EncabezadoPagina, Tarjeta } from '@/components/ui';
import { SIN_AVISO } from '@/lib/cambios';
import type { Proveedor } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { FormularioProveedor } from './ProveedorModal';

/** Alta (`/proveedores/nuevo`) o edición (`/proveedores/:id/editar`) de un proveedor en su propia página. */
export function ProveedorPage() {
  const { id } = useParams();
  const esNuevo = !id;
  const { pedir } = useApi();
  const navigate = useNavigate();
  // La misma consulta que la lista: al venir de ahí, los datos ya están.
  const { data, error } = useQuery({
    queryKey: ['proveedores', 'todos'],
    queryFn: () => pedir<Proveedor[]>('/proveedores?inactivos=true'),
    enabled: !esNuevo,
  });
  const proveedor = data?.find((p) => p.id === id);
  const nombre = proveedor?.nombre ?? 'Proveedor';
  const volver = () => navigate('/proveedores');

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={esNuevo ? 'Nuevo proveedor' : `Editar ${nombre}`}
        tituloEnBarra
        migas={[{ texto: 'Proveedores', a: '/proveedores' }, ...(esNuevo ? [{ texto: 'Nuevo proveedor' }] : [{ texto: nombre }, { texto: 'Editar' }])]}
      />
      {error ? (
        <AlertaError error={error} />
      ) : !esNuevo && !data ? (
        <EsqueletoSeccion>
          <EsqueletoTarjeta titulo={false} className="max-w-[var(--fk-ancho-formulario)]">
            <EsqueletoCampos campos={6} />
          </EsqueletoTarjeta>
        </EsqueletoSeccion>
      ) : !esNuevo && !proveedor ? (
        <AlertaError mensaje="No encontramos ese proveedor." />
      ) : (
        <Tarjeta className="max-w-[var(--fk-ancho-formulario)]">
          <FormularioProveedor
            key={proveedor?.id ?? 'nuevo'}
            proveedor={proveedor}
            onCancelar={volver}
            onGuardado={volver}
            onEliminado={() => navigate('/proveedores', { state: SIN_AVISO })}
          />
        </Tarjeta>
      )}
    </div>
  );
}
