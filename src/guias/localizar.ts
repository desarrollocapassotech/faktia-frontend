// Cómo encuentra una guía cada parte de la pantalla: por el texto que ve el usuario (el título de la
// tarjeta, la etiqueta del campo, el texto del botón). Así las pantallas no necesitan marcas propias.
// Si se cambia un texto de la UI, hay que cambiarlo también en su guía.

/** Busca un elemento visible dentro de `raiz` (la pantalla o el modal abierto). */
export type Localizador = (raiz: ParentNode) => HTMLElement | null;

const normalizar = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Se ve de verdad: ocupa lugar, y no está en un menú cerrado ni es texto solo para lectores de pantalla. */
export function seVe(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 4 && r.height > 4 && !el.closest('[inert]') && getComputedStyle(el).visibility !== 'hidden';
}

function buscar(raiz: ParentNode, selector: string, cumple: (el: HTMLElement) => boolean = () => true): HTMLElement | null {
  return Array.from(raiz.querySelectorAll<HTMLElement>(selector)).find((el) => cumple(el) && seVe(el)) ?? null;
}

const empieza = (texto: string | null | undefined, con: string) => normalizar(texto).startsWith(normalizar(con));

/** La tarjeta (o el número de resumen) con ese título. */
export const tarjeta =
  (titulo: string): Localizador =>
  (raiz) =>
    buscar(raiz, 'section', (el) => empieza(el.querySelector('h2')?.textContent, titulo));

/** El campo de un formulario, por su etiqueta. */
export const campo =
  (etiqueta: string): Localizador =>
  (raiz) =>
    buscar(raiz, 'label', (el) => empieza((el.querySelector('span') ?? el).textContent, etiqueta));

/** Un botón o link, por su texto o por el nombre del ícono. */
export const boton =
  (texto: string): Localizador =>
  (raiz) =>
    buscar(raiz, 'button, a', (el) => empieza(el.textContent, texto) || empieza(el.getAttribute('aria-label'), texto));

/** Lo que tenga ese nombre para lectores de pantalla (pestañas, buscadores, selectores). */
export const nombrado =
  (nombre: string): Localizador =>
  (raiz) =>
    buscar(raiz, '[aria-label]', (el) => empieza(el.getAttribute('aria-label'), nombre));

export const css =
  (selector: string): Localizador =>
  (raiz) =>
    buscar(raiz, selector);

/** Algo del marco de la app (menú, barra de arriba), que queda fuera de la pantalla. */
export const enElMarco =
  (loc: Localizador): Localizador =>
  () =>
    loc(document);

/** `loc`, buscado solo dentro de lo que encuentre `donde`. */
export const dentroDe =
  (donde: Localizador, loc: Localizador): Localizador =>
  (raiz) => {
    const caja = donde(raiz);
    return caja && loc(caja);
  };

/** El primero que se vea (ej.: las pestañas de escritorio o el botón "Filtrar" del celular). */
export const primero =
  (...locs: Localizador[]): Localizador =>
  (raiz) => {
    for (const loc of locs) {
      const el = loc(raiz);
      if (el) return el;
    }
    return null;
  };

/** El elemento que contiene a otro (ej.: la fila donde está un buscador). */
export const contenedorDe =
  (loc: Localizador): Localizador =>
  (raiz) =>
    loc(raiz)?.parentElement ?? null;

/** La tabla de la pantalla; con un solo renglón marcado alcanza para explicar, así que se marca entera. */
export const tabla: Localizador = css('table.fk-tabla');

/** Los filtros: la fila de pestañas en escritorio, el botón "Filtrar" en celular. */
export const filtros = (etiqueta: string): Localizador => primero(nombrado(etiqueta), boton('Filtrar'));

/** La pestaña elegida en pantalla, por su texto. */
export function pestanaElegida(texto: string): boolean {
  return Array.from(document.querySelectorAll<HTMLElement>('main [role="tab"][aria-selected="true"]')).some((el) => empieza(el.textContent, texto));
}
