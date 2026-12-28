import { Receipt, Truck, Users } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useComprobantesEnCuenta, useEmpresa } from '@/lib/modulos';

type Pestana = 'clientes' | 'proveedores' | 'comprobantes';

/** Clientes · Proveedores · Comprobantes. La de Comprobantes es su propia ruta (/comprobantes): sus links y filtros siguen igual. */
export function PestanasCuenta() {
  const { tiene } = useEmpresa();
  const enCuenta = useComprobantesEnCuenta();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const pestanas = [
    { id: 'clientes' as const, texto: 'Clientes', icono: Users, a: '/cuenta-corriente' },
    ...(tiene('materiales') ? [{ id: 'proveedores' as const, texto: 'Proveedores', icono: Truck, a: '/cuenta-corriente?ver=proveedores' }] : []),
    ...(enCuenta ? [{ id: 'comprobantes' as const, texto: 'Comprobantes', icono: Receipt, a: '/comprobantes' }] : []),
  ];
  const activa: Pestana = pathname.startsWith('/comprobantes') ? 'comprobantes' : params.get('ver') === 'proveedores' && tiene('materiales') ? 'proveedores' : 'clientes';
  if (pestanas.length < 2) return null;
  return (
    <div role="tablist" aria-label="Cuenta corriente" className="flex gap-1 overflow-x-auto border-b border-fk-borde [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {pestanas.map((x) => (
        <button
          key={x.id}
          type="button"
          role="tab"
          aria-selected={activa === x.id}
          // Entre clientes y proveedores es la misma pantalla: no suma pasos al "atrás" del navegador.
          onClick={() => navigate(x.a, { replace: x.id !== 'comprobantes' && activa !== 'comprobantes' })}
          className={`-mb-px flex min-h-10 shrink-0 items-center gap-2 border-b-2 px-4 py-2 text-sm whitespace-nowrap transition-colors ${
            activa === x.id ? 'border-fk-fiordo font-semibold text-fk-fiordo' : 'border-transparent font-medium text-fk-gris-texto hover:text-fk-grafito'
          }`}
        >
          <x.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          {x.texto}
        </button>
      ))}
    </div>
  );
}
