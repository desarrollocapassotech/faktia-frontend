import { useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Building2, ChartColumn, LogOut, Menu, MessagesSquare, X } from 'lucide-react';
import { BotonGuia, Guias } from '@/components/Guias';
import { EntornoBadge } from '@/components/EntornoBadge';
import { Cargando, ID_BARRA_MIGAS } from '@/components/ui';
import { useAdmin } from './contexto';
import { confirmarSalida } from '@/lib/cambios';

const NAV = [
  { a: '/admin/empresas', texto: 'Empresas', icono: Building2 },
  { a: '/admin/consultas', texto: 'Consultas', icono: MessagesSquare },
  { a: '/admin/uso', texto: 'Uso del asistente', icono: ChartColumn },
];

const claseItem = 'relative flex min-h-11 items-center gap-3 rounded-fk px-3 text-[15px] transition-colors';
const claseActivo =
  'bg-fk-blanco-roto/10 font-semibold text-fk-blanco-roto before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-fk-terracota';
const claseInactivo = 'font-medium text-fk-blanco-roto/80 hover:bg-fk-blanco-roto/5 hover:text-fk-blanco-roto';

/**
 * Marco del panel de administración de Faktia: misma identidad que la app (sidebar fiordo), con la
 * marca "Administración" para que nunca se confunda con la app de una empresa.
 */
export function LayoutAdmin() {
  const { estado, administrador, salir } = useAdmin();
  const location = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);
  if (estado === 'anonimo') return <Navigate to="/admin/login" replace state={{ desde: location.pathname }} />;
  if (estado === 'cargando') return <Cargando texto="Abriendo el panel…" />;

  const nav = (
    <nav aria-label="Administración" className="flex flex-col gap-1">
      {NAV.map((i) => (
        <NavLink key={i.a} to={i.a} onClick={() => setMenuAbierto(false)} className={({ isActive }) => `${claseItem} ${isActive ? claseActivo : claseInactivo}`}>
          <i.icono className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
          {i.texto}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-fk-blanco-roto">
      {/* Mobile: barra fiordo con el logo y el menú. */}
      <header className="fk-sobre-oscuro sticky top-0 z-40 flex h-14 items-center gap-2 bg-fk-fiordo px-2 lg:hidden">
        <button
          type="button"
          aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuAbierto}
          onClick={() => setMenuAbierto((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-fk text-fk-blanco-roto/80 hover:bg-fk-blanco-roto/10"
        >
          {menuAbierto ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
        </button>
        <img src="/brand/faktia-horizontal-negativo.svg" alt="Faktia" className="h-6 w-auto" />
        <span className="text-xs font-semibold tracking-[0.12em] text-fk-blanco-roto/80 uppercase">Administración</span>
        <div className="flex-1" />
        <EntornoBadge />
      </header>
      {menuAbierto && <div className="fk-sobre-oscuro sticky top-14 z-30 bg-fk-fiordo px-3 pb-4 lg:hidden">{nav}</div>}

      <aside className="fk-sobre-oscuro fixed inset-y-0 left-0 hidden w-[var(--fk-sidebar)] flex-col gap-8 bg-fk-fiordo px-3 py-6 text-fk-blanco-roto lg:flex">
        <div className="space-y-2 px-3">
          <img src="/brand/faktia-horizontal-negativo.svg" alt="Faktia" className="h-8 w-auto" />
          <p className="text-xs font-semibold tracking-[0.12em] text-fk-blanco-roto/80 uppercase">Administración</p>
        </div>
        <div className="flex-1">{nav}</div>
      </aside>

      <div className="flex min-w-0 flex-col lg:pl-[var(--fk-sidebar)]">
        <div className="border-b border-fk-borde">
          <div className="mx-auto flex min-h-12 w-full max-w-[var(--fk-ancho-contenido)] items-center gap-3 px-4 py-2 md:px-8 lg:min-h-16 lg:px-10">
            <div id={ID_BARRA_MIGAS} className="min-w-0 empty:hidden" />
            <div className="flex-1" />
            <EntornoBadge className="hidden lg:block" />
            <BotonGuia className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-fk px-3 text-sm font-medium text-fk-gris-texto transition-colors hover:bg-fk-niebla hover:text-fk-fiordo" />
            <span className="hidden truncate text-sm text-fk-gris-texto sm:inline">{administrador?.nombre ?? administrador?.email}</span>
            <button
              type="button"
              onClick={async () => (await confirmarSalida()) && salir()}
              data-tooltip="Salir del panel"
              aria-label="Salir del panel"
              className="inline-flex h-10 w-10 items-center justify-center rounded-fk text-fk-gris-texto hover:bg-fk-niebla hover:text-fk-fiordo"
            >
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        </div>
        <main className="mx-auto w-full max-w-[var(--fk-ancho-contenido)] px-4 py-6 md:px-8 lg:px-10 lg:py-8">
          <Outlet />
        </main>
      </div>
      <Guias usuarioId={administrador?.id} />
    </div>
  );
}
