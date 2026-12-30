import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  FileText,
  HardHat,
  House,
  LogOut,
  Package,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  Receipt,
  Settings,
  Sparkles,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/auth-context';
import { confirmarSalida } from '@/lib/cambios';
import { useComprobantesEnCuenta, useEmpresa, useObrasEnCuenta, type Modulo } from '@/lib/modulos';
import type { Certificado } from '@/lib/tipos';
import { adelantarRuta } from '@/lib/consultas';
import { useApi } from '@/lib/useApi';
import { useEstadoAsistente } from '@/lib/asistente';
import { useTituloContactos } from '@/lib/contactos';
import { BotonGuia, Guias } from './Guias';
import { EntornoBadge } from './EntornoBadge';
import { AccionesModal, Aviso, Boton, Etiqueta, ID_BARRA_MIGAS, Modal } from '@/components/ui';

/** `modulos`: el ítem se ve si la empresa tiene alguno de esos módulos habilitado. */
type ItemNav = { a: string; texto: string; icono: LucideIcon; secundario?: boolean; modulos?: Modulo[]; fin?: boolean };

function itemsNav(etiquetaPlural: string, conAsistente: boolean, tituloContactos: string): ItemNav[] {
  return [
    // Lo de todos los días primero; lo administrativo después. Con asistente, la primera pantalla es el chat.
    conAsistente ? { a: '/', texto: 'Asistente', icono: Sparkles, fin: true } : { a: '/', texto: 'Inicio', icono: House, fin: true },
    // Comercios con mostrador: la caja del día es lo primero.
    { a: '/caja', texto: 'Caja', icono: Banknote, modulos: ['caja'] },
    // Primero el presupuesto: de ahí sale cada trabajo.
    { a: '/presupuestos', texto: 'Presupuestos', icono: FileText, modulos: ['presupuestos'] },
    { a: '/proyectos', texto: etiquetaPlural, icono: HardHat, modulos: ['proyectos'] },
    { a: '/materiales', texto: 'Materiales', icono: Package, modulos: ['materiales'] },
    { a: '/cuenta-corriente', texto: 'Cuenta corriente', icono: Wallet, modulos: ['cuenta-corriente'] },
    { a: '/comprobantes', texto: 'Comprobantes', icono: Receipt, modulos: ['comprobantes', 'recibos'] },
    // Secundario: va pegado al fondo del menú. Clientes y proveedores son una sola sección, con pestañas adentro.
    { a: '/clientes', texto: tituloContactos, icono: Users, secundario: true },
    { a: '/configuracion', texto: 'Configuración', icono: Settings, secundario: true },
  ];
}

const CLAVE_MENU = 'fk-menu';
const pantallaAncha = () => window.matchMedia('(min-width: 1280px)').matches;

const claseMenuBase =
  'fk-sobre-oscuro flex shrink-0 flex-col gap-8 overflow-y-auto bg-fk-fiordo py-6 text-fk-blanco-roto transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] [scrollbar-width:thin] [scrollbar-color:color-mix(in_srgb,var(--fk-blanco-roto)_25%,transparent)_transparent]';
const claseMenuExpandido = 'w-[var(--fk-sidebar)] px-3';
/** En celular el menú es un panel que se abre encima: no le saca lugar a la pantalla y va más ancho. */
const claseMenuMovil = 'w-64 max-w-[92vw] px-3';
const claseMenuColapsado = 'w-[var(--fk-sidebar-colapsado)] px-3';

// Ítem del menú: texto en blanco roto; el activo lleva una barra terracota de 3 px a la izquierda,
// además de fondo y peso (la barra sola no llega a 3:1 contra el fiordo).
const claseItem = 'relative flex min-h-11 items-center rounded-fk text-[15px] transition-colors';
const claseItemActivo =
  'bg-fk-blanco-roto/10 font-semibold text-fk-blanco-roto before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-fk-terracota';
const claseItemInactivo = 'font-medium text-fk-blanco-roto/80 hover:bg-fk-blanco-roto/5 hover:text-fk-blanco-roto';

const claseBotonIcono =
  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk text-fk-blanco-roto/80 transition-colors hover:bg-fk-blanco-roto/10 hover:text-fk-blanco-roto';

/**
 * Al ingresar con contraseña, si la empresa todavía no factura en producción: un modal que lo
 * avisa y lleva a cargar el certificado (o antes a completar los datos, si faltan). No aparece al
 * recargar la página ni si ya se está en esa pantalla.
 */
function AvisoConfiguracionPendiente() {
  const { tenant, recienIngresado, ingresoVisto } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const yaEstaAhi = location.pathname.startsWith('/primeros-pasos') || location.search.includes('tab=certificados');
  // Solo para quien factura con ARCA: sin el módulo de comprobantes, el certificado no hace falta.
  // El empleado de mostrador no configura nada: el aviso es para la oficina.
  const { tiene, esEmpleado } = useEmpresa();
  const factura = tiene('comprobantes') && !esEmpleado;
  const abierto = factura && recienIngresado && tenant?.ambienteArca !== 'PRODUCCION' && !yaEstaAhi;

  // Si el ingreso llevó directo a esa pantalla, el aviso ya no hace falta (ni más tarde, al salir de ahí).
  useEffect(() => {
    if (recienIngresado && yaEstaAhi) ingresoVisto();
  }, [recienIngresado, yaEstaAhi, ingresoVisto]);
  const faltanDatos = tenant?.datosFiscalesCompletos === false;

  function ir() {
    ingresoVisto();
    navigate(faltanDatos ? '/primeros-pasos' : '/configuracion?tab=certificados');
  }

  return (
    <Modal abierto={abierto} titulo={faltanDatos ? 'Falta configurar tu empresa' : 'Falta cargar el certificado'} onCerrar={ingresoVisto}>
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-fk-pendiente-fondo text-fk-pendiente-texto">
          <ShieldAlert className="h-6 w-6" strokeWidth={1.75} aria-hidden />
        </span>
        <p className="text-sm text-fk-gris-texto">
          {faltanDatos
            ? 'Completá los datos de tu empresa y cargá el certificado de ARCA para facturar de verdad.'
            : 'Sin el certificado de ARCA, tus comprobantes salen sin validez fiscal.'}
        </p>
        <AccionesModal className="justify-center self-stretch">
          <Boton variante="fantasma" onClick={ingresoVisto}>
            Más tarde
          </Boton>
          <Boton onClick={ir}>{faltanDatos ? 'Completar ahora' : 'Cargar certificado'}</Boton>
        </AccionesModal>
      </div>
    </Modal>
  );
}

/**
 * En la barra de arriba, mientras la empresa está en pruebas: qué le falta para facturar de verdad
 * (datos fiscales, certificado o activar producción) y un click para resolverlo.
 */
function AdvertenciaPendiente() {
  const { tenant } = useAuth();
  const { pedir } = useApi();
  const faltanDatos = tenant?.datosFiscalesCompletos === false;
  const certificados = useQuery({
    queryKey: ['certificados'],
    queryFn: () => pedir<Certificado[]>('/configuracion/certificados'),
    enabled: !faltanDatos,
  });
  if (!faltanDatos && !certificados.data) return null;

  const tieneCertificado = certificados.data?.some((c) => c.ambiente === 'PRODUCCION') ?? false;
  const { texto, a } = faltanDatos
    ? { texto: 'Faltan los datos fiscales', a: '/primeros-pasos' }
    : tieneCertificado
      ? { texto: 'Falta activar producción', a: '/configuracion?tab=produccion' }
      : { texto: 'Falta el certificado', a: '/configuracion?tab=certificados' };

  return (
    <Link
      to={a}
      data-tooltip="Tus comprobantes todavía no tienen validez fiscal"
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-fk-pendiente-texto/30 bg-fk-pendiente-fondo px-3 text-xs font-semibold text-fk-pendiente-texto transition-colors hover:border-fk-pendiente-texto/60"
    >
      <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="whitespace-nowrap">{texto}</span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
    </Link>
  );
}

/** "Ana María Pérez" → "AP"; sin nombre, la primera letra del email. */
function inicialesDe(nombre: string | null | undefined, email: string | undefined): string {
  const palabras = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (palabras.length > 0) {
    const letras = palabras.length === 1 ? palabras[0].charAt(0) : palabras[0].charAt(0) + palabras[palabras.length - 1].charAt(0);
    return letras.toUpperCase();
  }
  return (email?.charAt(0) || 'U').toUpperCase();
}

export function AppLayout() {
  const { usuario, tenant, logout } = useAuth();
  const queryClient = useQueryClient();
  const { pedir } = useApi();
  const location = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);
  // Abierto (con los nombres a la vista) salvo que el usuario lo cierre; se recuerda. En pantallas
  // medianas arranca cerrado y se abre por encima del contenido.
  const [colapsado, setColapsadoEstado] = useState(() => {
    const guardado = localStorage.getItem(CLAVE_MENU);
    return guardado ? guardado === 'cerrado' : !pantallaAncha();
  });
  const setColapsado = (v: boolean | ((c: boolean) => boolean)) =>
    setColapsadoEstado((c) => {
      const nuevo = typeof v === 'function' ? v(c) : v;
      localStorage.setItem(CLAVE_MENU, nuevo ? 'cerrado' : 'abierto');
      return nuevo;
    });
  const menuDesktopRef = useRef<HTMLDivElement>(null);

  async function salir() {
    if (!(await confirmarSalida())) return;
    queryClient.clear(); // no dejar datos de la empresa en memoria para la próxima sesión
    logout();
  }

  useEffect(() => {
    setMenuAbierto(false);
  }, [location.pathname]);

  // Pantallas medianas: con el menú expandido, un click fuera de él lo colapsa (en las anchas queda abierto).
  useEffect(() => {
    if (colapsado || pantallaAncha()) return;
    function onMouseDown(e: MouseEvent) {
      if (menuDesktopRef.current?.contains(e.target as Node)) return;
      setColapsado(true);
    }
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [colapsado]);

  useEffect(() => {
    if (!menuAbierto) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuAbierto]);

  const iniciales = inicialesDe(usuario?.nombre, usuario?.email);
  const nombreEmpresa = tenant?.nombre ?? 'Mi perfil';
  // Quién está usando el sistema; sin nombre cargado, la parte del correo antes de la @.
  const nombrePersona = usuario?.nombre?.trim() || usuario?.email?.split('@')[0] || nombreEmpresa;
  const enPerfil = location.pathname.startsWith('/perfil');
  const empresa = useEmpresa();
  const asistente = useEstadoAsistente(!empresa.esEmpleado);
  // Con Cuenta corriente, Comprobantes es una pestaña de ella: sale del menú y marca Cuenta corriente.
  const comprobantesEnCuenta = useComprobantesEnCuenta();
  // Las obras también viven en la cuenta de cada cliente: sin sección propia.
  const obrasEnCuenta = useObrasEnCuenta();
  const dentroDeCuenta = (comprobantesEnCuenta && location.pathname.startsWith('/comprobantes')) || (obrasEnCuenta && location.pathname.startsWith('/proyectos'));
  const tituloContactos = useTituloContactos();
  // El empleado de mostrador tiene la caja del día, los clientes y proveedores, y su perfil.
  const NAV = empresa.esEmpleado
    ? itemsNav(empresa.etiquetaPlural, false, tituloContactos).filter((i) => i.a === '/caja' || i.a === '/clientes')
    : itemsNav(empresa.etiquetaPlural, asistente.data?.disponible === true, tituloContactos).filter(
        (i) => (!i.modulos || i.modulos.some((m) => empresa.tiene(m))) && !(comprobantesEnCuenta && i.a === '/comprobantes') && !(obrasEnCuenta && i.a === '/proyectos'),
      );
  // Con una sola sección no hay nada que navegar: sin barra lateral ni menú; el logo va arriba.
  const sinMenu = NAV.length <= 1;
  const permitidaEmpleado = location.pathname === '/caja' || location.pathname.startsWith('/clientes') || location.pathname.startsWith('/proveedores') || location.pathname.startsWith('/perfil');
  // El ambiente de pruebas de ARCA solo importa si la empresa factura.
  // Y solo donde se factura o se configura: en obras, presupuestos o cuenta corriente es ruido.
  const pantallaFiscal = ['/comprobantes', '/configuracion', '/primeros-pasos'].some((r) => location.pathname.startsWith(r));
  const enPruebas = tenant?.ambienteArca === 'HOMOLOGACION' && empresa.tiene('comprobantes') && pantallaFiscal;
  // Empresa recién registrada: en Configuración y en Primeros pasos ya está el formulario, ahí el aviso sobra.
  const enConfiguracion = location.pathname.startsWith('/configuracion') || location.pathname.startsWith('/primeros-pasos');
  // El aviso habla de facturar: sin el módulo de comprobantes no tiene sentido.
  const faltanDatosFiscales = tenant?.datosFiscalesCompletos === false && empresa.tiene('comprobantes') && !enConfiguracion && !empresa.esEmpleado;

  function renderNav(enRiel: boolean) {
    return (
      <nav aria-label="Principal" className="flex flex-1 flex-col gap-1">
        {NAV.map((item, i) => {
          const primerSecundario = item.secundario && !NAV[i - 1]?.secundario;
          return (
            <NavLink
              key={item.a}
              to={item.a}
              end={item.fin}
              aria-label={enRiel ? item.texto : undefined}
              data-tooltip={enRiel ? item.texto : undefined}
              data-tooltip-lado="derecha"
              onClick={() => setMenuAbierto(false)}
              // Los datos de la pantalla se piden apenas el mouse (o el dedo) llega al ítem, antes del click.
              onMouseEnter={() => adelantarRuta(queryClient, item.a, pedir)}
              onFocus={() => adelantarRuta(queryClient, item.a, pedir)}
              onTouchStart={() => adelantarRuta(queryClient, item.a, pedir)}
              className={({ isActive }) =>
                [
                  claseItem,
                  enRiel ? 'justify-center px-0' : 'gap-3 px-3',
                  primerSecundario ? 'mt-auto' : '',
                  isActive || (item.a === '/cuenta-corriente' && dentroDeCuenta) || (item.a === '/clientes' && location.pathname.startsWith('/proveedores'))
                    ? claseItemActivo
                    : claseItemInactivo,
                ].join(' ')
              }
            >
              <item.icono className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
              {!enRiel && (
                <span className="truncate">{item.texto}</span>
              )}
            </NavLink>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="min-h-screen bg-fk-blanco-roto">
      {/* Mobile: barra fiordo con el logo y el menú desplegable. */}
      <header className="fk-sobre-oscuro sticky top-0 z-40 flex h-14 items-center gap-2 bg-fk-fiordo px-2 lg:hidden">
        {!sinMenu && (
          <button
            type="button"
            aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuAbierto}
            aria-controls="menu-mobile"
            onClick={() => setMenuAbierto((v) => !v)}
            className={claseBotonIcono}
          >
            {menuAbierto ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
          </button>
        )}
        <img src="/brand/faktia-horizontal-negativo.svg" alt="Faktia" className={`h-7 w-auto ${sinMenu ? 'ml-2' : ''}`} />
        <div className="flex-1" />
        {/* QA o Local: no es producción. */}
        <EntornoBadge />
        <BotonGuia soloIcono className={claseBotonIcono} />
        {/* Sin menú, el perfil (cambiar la contraseña) queda a mano en la barra. */}
        {sinMenu && (
          <Link to="/perfil" aria-label={`Mi perfil — ${nombrePersona}, ${nombreEmpresa}`} data-tooltip="Mi perfil" className={claseBotonIcono}>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-fk-blanco-roto/15 text-[13px] font-semibold" aria-hidden>
              {iniciales}
            </span>
          </Link>
        )}
        <button type="button" onClick={() => void salir()} aria-label="Cerrar sesión" data-tooltip="Cerrar sesión" className={claseBotonIcono}>
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>
      </header>

      {menuAbierto && !sinMenu && (
        <button
          type="button"
          aria-label="Cerrar menú"
          tabIndex={-1}
          className="fixed inset-x-0 top-14 bottom-0 z-30 bg-fk-grafito/40 lg:hidden"
          onClick={() => setMenuAbierto(false)}
        />
      )}
      {!sinMenu && (
        <aside
          id="menu-mobile"
          aria-hidden={!menuAbierto}
          inert={!menuAbierto}
          className={[
            claseMenuBase,
            claseMenuMovil,
            'fixed top-14 bottom-0 left-0 z-40 transition-transform duration-200 ease-out lg:hidden',
            menuAbierto ? 'translate-x-0' : '-translate-x-full',
          ].join(' ')}
        >
          {renderNav(false)}
          <div className="border-t border-fk-blanco-roto/15 pt-4">
            <Link
              to="/perfil"
              aria-label={`Mi perfil — ${nombrePersona}, ${nombreEmpresa}`}
              className={`${claseItem} gap-3 px-3 ${enPerfil ? claseItemActivo : claseItemInactivo}`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fk-blanco-roto/15 text-[13px] font-semibold" aria-hidden>
                {iniciales}
              </span>
              <span className="min-w-0 leading-tight">
              <span className="block truncate">{nombrePersona}</span>
              <span className="block truncate text-xs font-normal text-fk-blanco-roto/70">{nombreEmpresa}</span>
            </span>
            </Link>
          </div>
        </aside>
      )}

      {/* Desktop: sidebar fiordo a toda la altura, con el logo arriba. */}
      {!sinMenu && (
        <div ref={menuDesktopRef} className="fixed inset-y-0 left-0 z-30 hidden lg:flex">
          <aside className={['h-full', claseMenuBase, colapsado ? claseMenuColapsado : claseMenuExpandido].join(' ')}>
            <div className={`flex h-10 items-center ${colapsado ? 'justify-center' : 'px-3'}`}>
              {colapsado ? (
                <img src="/brand/faktia-icono-negativo.svg" alt="Faktia" className="h-8 w-8" />
              ) : (
                <img src="/brand/faktia-horizontal-negativo.svg" alt="Faktia" className="h-8 w-auto" />
              )}
            </div>
            {renderNav(colapsado)}
            <button
              type="button"
              onClick={() => setColapsado((c) => !c)}
              aria-label={colapsado ? 'Expandir menú' : 'Colapsar menú'}
              aria-expanded={!colapsado}
              data-tooltip={colapsado ? 'Expandir menú' : undefined}
              data-tooltip-lado="derecha"
              className={`${claseItem} ${claseItemInactivo} ${colapsado ? 'justify-center px-0' : 'gap-3 px-3'}`}
            >
              {colapsado ? (
                <PanelLeftOpen className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
              ) : (
                <>
                  <PanelLeftClose className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
                  <span className="whitespace-nowrap">Colapsar</span>
                </>
              )}
            </button>
          </aside>
        </div>
      )}

      <div
        className={[
          'flex min-w-0 flex-col transition-[padding-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          sinMenu ? '' : colapsado ? 'lg:pl-[var(--fk-sidebar-colapsado)]' : 'lg:pl-[var(--fk-sidebar)]',
        ].join(' ')}
      >
        {/* Barra de cuenta: ambiente y usuario, sobre el fondo de la app. En mobile solo aparece si hay que avisar el ambiente. */}
        <div className={`border-b border-fk-borde ${enPruebas ? '' : 'hidden has-[nav]:block lg:block'}`}>
          {/* Un solo renglón (un nombre largo se corta); con los avisos de pruebas puede no entrar todo y pasa a dos. */}
          <div
            className={`mx-auto flex min-h-12 w-full max-w-[var(--fk-ancho-contenido)] flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2 md:px-8 lg:min-h-16 lg:px-10 ${enPruebas ? '' : 'sm:flex-nowrap'}`}
          >
            {/* Migas de la página actual (las pone EncabezadoPagina con un portal). En celular van en su
                propia línea y los avisos (ambiente, certificado) pasan abajo, sin taparlas. */}
            {sinMenu && <img src="/brand/faktia-horizontal.svg" alt="Faktia" className="hidden h-8 w-auto shrink-0 lg:block" />}
            <div id={ID_BARRA_MIGAS} className="min-w-0 empty:hidden max-sm:basis-full" />
            {enPruebas && (
              // Lleva a terminar la configuración (certificado y paso a producción).
              <Link to="/primeros-pasos" data-tooltip="Terminar la configuración para facturar de verdad" className="shrink-0 rounded-full whitespace-nowrap hover:opacity-80">
                <Etiqueta tono="pendiente">Ambiente de pruebas</Etiqueta>
              </Link>
            )}
            <div className="flex-1" />
            {enPruebas && <AdvertenciaPendiente />}
            <div className="hidden shrink-0 items-center gap-1 lg:flex">
              <EntornoBadge className="mr-2" />
              <BotonGuia className="inline-flex min-h-10 items-center gap-2 rounded-fk px-3 text-sm font-medium text-fk-gris-texto transition-colors hover:bg-fk-niebla hover:text-fk-fiordo" />
              <Link
                to="/perfil"
                aria-label={`Mi perfil — ${nombrePersona}, ${nombreEmpresa}`}
                data-tooltip="Mi perfil"
                aria-current={enPerfil ? 'page' : undefined}
                className={`flex min-h-10 min-w-0 items-center gap-3 rounded-fk py-1 pr-3 pl-1 transition-colors hover:bg-fk-niebla ${enPerfil ? 'bg-fk-niebla' : ''}`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fk-niebla text-[13px] font-semibold text-fk-fiordo" aria-hidden>
                  {iniciales}
                </span>
                <span className="max-w-[14rem] min-w-0 text-left leading-tight">
                  <span className="block truncate text-sm font-medium text-fk-grafito">{nombrePersona}</span>
                  <span className="block truncate text-xs text-fk-gris-texto">{nombreEmpresa}</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void salir()}
                aria-label="Cerrar sesión"
                data-tooltip="Cerrar sesión"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk text-fk-gris-texto transition-colors hover:bg-fk-niebla hover:text-fk-fiordo"
              >
                <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>

        <main className="mx-auto w-full max-w-[var(--fk-ancho-contenido)] min-w-0 flex-1 px-4 pt-5 pb-8 md:px-8 lg:px-10 lg:pt-6 lg:pb-10">
          {faltanDatosFiscales && (
            <div className="mb-5">
              <Aviso tono="azul">
                Para empezar a facturar, completá los datos fiscales de tu empresa.{' '}
                <Link to="/primeros-pasos" className="font-semibold text-fk-fiordo underline underline-offset-2">
                  Completar ahora
                </Link>
              </Aviso>
            </div>
          )}
          {empresa.esEmpleado && !permitidaEmpleado ? <Navigate to="/caja" replace /> : <Outlet />}
        </main>
      </div>

      <AvisoConfiguracionPendiente />
      <Guias usuarioId={usuario?.id} />
    </div>
  );
}
