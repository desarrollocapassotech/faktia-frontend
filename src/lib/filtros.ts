import type { GrupoFiltro, OpcionFiltro } from '@/components/ui';

/** Arma un grupo de opciones para la hoja de filtros de celular, con el tipo de cada pantalla (evita castear en cada página). */
export function grupoOpciones<T extends string>(etiqueta: string, opciones: Array<OpcionFiltro<T>>, valor: T, onCambiar: (valor: T) => void): GrupoFiltro {
  return { etiqueta, opciones, valor, onCambiar: (v) => onCambiar(v as T) };
}
