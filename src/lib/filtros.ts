import type { GrupoFiltro, OpcionFiltro } from '@/components/ui';

/** Arma un grupo de opciones para la hoja de filtros de celular, con el tipo de cada pantalla (evita castear en cada página). */
export function grupoOpciones<T extends string>(etiqueta: string, opciones: Array<OpcionFiltro<T>>, valor: T, onCambiar: (valor: T) => void): GrupoFiltro {
  return { etiqueta, opciones, valor, onCambiar: (v) => onCambiar(v as T) };
}

/** Con menos registros que estos, una lista no muestra buscador ni filtros: se ve entera de un vistazo. */
export const MIN_PARA_FILTRAR = 3;

/** Algunas listas llegan recortadas del backend: desde acá no se puede asegurar qué falta, y se ofrece todo. */
const LISTA_RECORTADA = 200;

export const hayParaFiltrar = (total: number | undefined): boolean => (total ?? 0) >= MIN_PARA_FILTRAR;

/** Si hay algo que mostrar con "Mostrar inactivos". `registros` son todos, con los inactivos. */
export const hayInactivos = (registros: Array<{ activo: boolean }> | undefined): boolean =>
  Boolean(registros && (registros.length >= LISTA_RECORTADA || registros.some((r) => !r.activo)));

/**
 * Las opciones de un filtro que sirven de algo: las que tienen registros y no los tienen todos (esa
 * daría lo mismo que "Todos"). Sin ninguna, `opciones` queda vacío y el filtro no se dibuja. `valor` es
 * el que hay que aplicar: si la opción elegida ya no está, "Todos", para que nada quede escondido.
 */
export function opcionesUtiles<T extends string>(
  opciones: Array<OpcionFiltro<T>>,
  todos: T,
  elegido: T,
  total: number | undefined,
  cuantos: (id: T) => number,
): { opciones: Array<OpcionFiltro<T>>; valor: T } {
  if (total === undefined) return { opciones: [], valor: elegido };
  if (!hayParaFiltrar(total)) return { opciones: [], valor: todos };
  const utiles = opciones.filter((o) => o.id === todos || (cuantos(o.id) > 0 && cuantos(o.id) < total));
  if (utiles.length < 2) return { opciones: [], valor: todos };
  // La primera es la de entrada: si no quedó (nada "En curso"), pasa a serlo "Todos".
  const conEntrada = utiles.some((o) => o.id === opciones[0].id);
  return {
    opciones: conEntrada ? utiles : [...utiles.filter((o) => o.id === todos), ...utiles.filter((o) => o.id !== todos)],
    valor: utiles.some((o) => o.id === elegido) ? elegido : todos,
  };
}

/** `opcionesUtiles` contando sobre la lista completa, sin filtrar. */
export function opcionesConRegistros<T extends string, R>(
  opciones: Array<OpcionFiltro<T>>,
  todos: T,
  elegido: T,
  registros: R[] | undefined,
  cumple: (registro: R, id: T) => boolean,
): { opciones: Array<OpcionFiltro<T>>; valor: T } {
  if (registros && registros.length >= LISTA_RECORTADA) return { opciones, valor: elegido };
  return opcionesUtiles(opciones, todos, elegido, registros?.length, (id) => (registros ?? []).filter((r) => cumple(r, id)).length);
}
