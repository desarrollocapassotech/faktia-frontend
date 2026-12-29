import { useQuery } from '@tanstack/react-query';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { EsqueletoPagina, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AlertaError } from '@/components/ui';
import { rutaObraEnCuenta, useEmpresa, useObrasEnCuenta } from '@/lib/modulos';
import type { ProyectoDetalle } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { PanelObra } from './PanelObra';

/** `/proyectos/:id`. Con Cuenta corriente, la obra se ve en la cuenta de su cliente: los links viejos llevan ahí. */
export function ProyectoDetallePage() {
  const { id = '' } = useParams();
  const enCuenta = useObrasEnCuenta();
  return enCuenta ? <AbrirEnCuenta id={id} /> : <PanelObra id={id} />;
}

/** Busca de qué cliente es y abre su cuenta con la obra elegida (sigue `?entrega=1`, `importe` y `moneda`). */
function AbrirEnCuenta({ id }: { id: string }) {
  const { pedir } = useApi();
  const { search } = useLocation();
  const { etiquetaPlural } = useEmpresa();
  const { data: p, error } = useQuery({
    queryKey: ['proyecto', id],
    queryFn: () => pedir<ProyectoDetalle>(`/proyectos/${id}`),
  });
  if (error) return <AlertaError error={error} />;
  if (!p)
    return (
      <EsqueletoPagina migas={[{ texto: 'Cuenta corriente', a: '/cuenta-corriente' }, { texto: etiquetaPlural }]} indicadores={3}>
        <EsqueletoTarjeta>
          <EsqueletoTabla columnas={4} numericas={[3]} filas={3} />
        </EsqueletoTarjeta>
      </EsqueletoPagina>
    );
  const extra = search.replace(/^\?/, '');
  return <Navigate to={rutaObraEnCuenta(p, extra ? `&${extra}` : '')} replace />;
}
