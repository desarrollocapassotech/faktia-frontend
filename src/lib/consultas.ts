import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { Cliente, CuentaCc, FilaComprobantes, Paginado, PresupuestoResumen, ProyectoResumen, ResumenCc } from './tipos';

type Pedir = <T>(ruta: string) => Promise<T>;

/** Cuántos comprobantes trae la consulta sin filtros del listado. */
export const MAX_COMPROBANTES_TODOS = 100;
/** Días hacia adelante de "próximos vencimientos" en Cuenta corriente. */
export const DIAS_PROXIMOS_CC = 15;

/**
 * Las primeras consultas de las pantallas del menú. Las usan las pantallas y el menú: al pasar el mouse
 * (o apoyar el dedo) sobre un ítem se piden antes del click, así la pantalla abre con los datos listos o en camino.
 */
export const consultas = {
  clientesTodos: (pedir: Pedir) =>
    queryOptions({ queryKey: ['clientes', { q: '', inactivos: true }], queryFn: () => pedir<Cliente[]>('/clientes?incluirInactivos=true') }),
  comprobantesTodos: (pedir: Pedir) =>
    queryOptions({
      queryKey: ['comprobantes', 'todos'],
      queryFn: () => pedir<Paginado<FilaComprobantes>>(`/comprobantes?pagina=1&porPagina=${MAX_COMPROBANTES_TODOS}&incluirRecibos=true`),
    }),
  proyectosTodos: (pedir: Pedir) => queryOptions({ queryKey: ['proyectos', ''], queryFn: () => pedir<ProyectoResumen[]>('/proyectos') }),
  presupuestosTodos: (pedir: Pedir) =>
    queryOptions({ queryKey: ['presupuestos', ''], queryFn: () => pedir<PresupuestoResumen[]>('/presupuestos') }),
  resumenCc: (pedir: Pedir) =>
    queryOptions({
      queryKey: ['cuenta-corriente', 'resumen', DIAS_PROXIMOS_CC],
      queryFn: () => pedir<ResumenCc>(`/cuenta-corriente/resumen?diasProximos=${DIAS_PROXIMOS_CC}`),
    }),
  cuentasCc: (pedir: Pedir) => queryOptions({ queryKey: ['cuenta-corriente', 'cuentas'], queryFn: () => pedir<CuentaCc[]>('/cuenta-corriente/cuentas') }),
};

/** Pide de antemano lo que va a mostrar la pantalla de esa ruta del menú. Lo que está fresco en la caché no se vuelve a pedir. */
export function adelantarRuta(queryClient: QueryClient, ruta: string, pedir: Pedir) {
  const pedidas =
    ruta === '/clientes'
      ? [consultas.clientesTodos(pedir)]
      : ruta === '/comprobantes'
        ? [consultas.comprobantesTodos(pedir), consultas.clientesTodos(pedir)]
        : ruta === '/proyectos'
          ? [consultas.proyectosTodos(pedir), consultas.clientesTodos(pedir)]
          : ruta === '/presupuestos'
            ? [consultas.presupuestosTodos(pedir)]
            : ruta === '/cuenta-corriente'
              ? [consultas.resumenCc(pedir), consultas.cuentasCc(pedir)]
              : [];
  // Los errores no se muestran acá: si falla, la pantalla lo vuelve a pedir y muestra el error.
  for (const consulta of pedidas) void queryClient.prefetchQuery(consulta as Parameters<QueryClient['prefetchQuery']>[0]);
}
