import { Truck, Users } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useConProveedores } from '@/lib/contactos';

/** Clientes · Proveedores: una sola sección del menú. Cada pestaña es su propia ruta (/clientes, /proveedores). */
export function PestanasContactos() {
  const conProveedores = useConProveedores();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!conProveedores) return null;
  const pestanas = [
    { a: '/clientes', texto: 'Clientes', icono: Users },
    { a: '/proveedores', texto: 'Proveedores', icono: Truck },
  ];
  return (
    <div role="tablist" aria-label="Contactos" className="flex gap-1 overflow-x-auto border-b border-fk-borde [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {pestanas.map((x) => {
        const activa = pathname.startsWith(x.a);
        return (
          <button
            key={x.a}
            type="button"
            role="tab"
            aria-selected={activa}
            // Es la misma sección: cambiar de pestaña no suma pasos al "atrás" del navegador.
            onClick={() => navigate(x.a, { replace: true })}
            className={`-mb-px flex min-h-10 shrink-0 items-center gap-2 border-b-2 px-4 py-2 text-sm whitespace-nowrap transition-colors ${
              activa ? 'border-fk-fiordo font-semibold text-fk-fiordo' : 'border-transparent font-medium text-fk-gris-texto hover:text-fk-grafito'
            }`}
          >
            <x.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {x.texto}
          </button>
        );
      })}
    </div>
  );
}
