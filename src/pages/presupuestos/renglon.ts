import { leerNumero, numeroCorto } from '@/lib/numeros';
import type { Presupuesto, Superficie } from '@/lib/tipos';

/** Un renglón del presupuesto mientras se edita. */
export interface ItemForm {
  clave: string;
  descripcion: string;
  /** Texto libre ("4", "1.200,5"); en metros, el ancho (valor de EntradaNumero). */
  cantidad: string;
  /** Solo en metros. */
  largo: string;
  /** Solo con la unidad `otro`: la que se escribió a mano ("juegos"). */
  otra: string;
  unidad: UnidadItem;
  unitario: string;
  /** Total de un presupuesto viejo que no da justo por la cantidad: vale hasta que se cargue el importe unitario. */
  totalFijo?: string;
}

let n = 0;
export const nuevoItem = (descripcion = '', unitario = '', cantidad = '', unidad: UnidadItem = ''): ItemForm => ({ clave: `i${++n}`, cantidad, largo: '', otra: '', unidad, descripcion, unitario });

/** Cantidad escrita como medidas: "10 x 12 m", "10 m × 12 m", "3 x 10 x 12". */
const MEDIDAS = /^\s*\d[\d.,]*(?:\s*(?:m|mts?|metros?)?\.?\s*(?:x|×|\*|por)\s*\d[\d.,]*)+/i;

/**
 * Número con el que empieza la cantidad ("4", "120 m²") o la multiplicación de las medidas ("10 x 12 m");
 * sin número cuenta como 1. Mismo criterio que el backend (`cantidadNumerica`), que es el que calcula el
 * total que se guarda.
 */
export function cantidadNumerica(cantidad: string): number {
  const factores = (MEDIDAS.exec(cantidad)?.[0] ?? /^\s*\d[\d.,]*/.exec(cantidad)?.[0] ?? '').match(/\d[\d.,]*/g) ?? [];
  const total = factores.reduce((t, f) => t * (leerNumero(f.replace(/[.,]+$/, '')) ?? 1), 1);
  return Number(total.toFixed(6));
}

/** Unidades para elegir. `''` es por unidad: la cantidad va sola ("4"). Con `m` se cargan ancho y largo; `otro` es una escrita a mano. */
export type UnidadItem = '' | 'm' | 'm²' | 'm³' | 'kg' | 'hora' | 'día' | 'otro';
export const UNIDADES_ITEM: Array<{ id: UnidadItem; texto: string }> = [
  { id: '', texto: 'Unidad' },
  { id: 'm', texto: 'Metros' },
  { id: 'm²', texto: 'm²' },
  { id: 'm³', texto: 'm³' },
  { id: 'kg', texto: 'kg' },
  { id: 'hora', texto: 'Horas' },
  { id: 'día', texto: 'Días' },
];

/** Cómo puede venir escrita cada unidad al final de la cantidad. */
const ESCRITA: Array<[UnidadItem, RegExp]> = [
  ['', /^(u|un|unid|unidad|unidades)?\.?$/i],
  ['m', /^(m|ml|mts?|metros?)\.?$/i],
  ['m²', /^(m2|m²|mts?2|mts?²|metros? cuadrados?)\.?$/i],
  ['m³', /^(m3|m³|metros? c[uú]bicos?)\.?$/i],
  ['kg', /^(kgs?|kilos?)\.?$/i],
  ['hora', /^(h|hs|hrs?|horas?)\.?$/i],
  ['día', /^d[ií]as?$/i],
];

type Cantidad = Pick<ItemForm, 'cantidad' | 'largo' | 'otra' | 'unidad'>;
const corto = (v: string | number) => numeroCorto(v, 4);
/** Texto en formato argentino ("1.200,5") → valor de un EntradaNumero ("1200.5"). */
const aValor = (texto: string) => String(cantidadNumerica(texto));

/**
 * Cantidad escrita toda junta → sus campos: "120 m²" → 120 en m²; "10 x 12 m" y "10 x 12 m = 120 m²" →
 * metros, 10 de ancho por 12 de largo; "2 juegos" → 2 y otra unidad. Si no empieza con un número ("varios"), null.
 */
export function separarCantidad(texto: string): Cantidad | null {
  const t = texto.trim();
  const numeros = (MEDIDAS.exec(t)?.[0] ?? /^\d[\d.,]*/.exec(t)?.[0])?.trim();
  const factores = numeros?.match(/\d[\d.,]*/g) ?? [];
  if (!numeros) return null;
  const resto = t.slice(numeros.length).replace(/\s*=.*$/, '').trim();
  const unidad = ESCRITA.find(([, re]) => re.test(resto))?.[0];
  if (factores.length === 2 && (unidad === '' || unidad === 'm' || unidad === 'm²')) return { cantidad: aValor(factores[0]), largo: aValor(factores[1]), otra: '', unidad: 'm' };
  // Tres medidas en metros no entran en ancho y largo: queda el texto con su unidad tal cual.
  if (unidad === undefined || (unidad === 'm' && factores.length > 1)) return { cantidad: numeros, largo: '', otra: resto, unidad: 'otro' };
  return { cantidad: unidad === 'm' ? aValor(numeros) : numeros, largo: '', otra: '', unidad };
}

/** La unidad como se ve en su campo. */
export const unidadVisible = (i: Cantidad) => (i.unidad === 'otro' && i.otra) || (UNIDADES_ITEM.find((u) => u.id === i.unidad)?.texto ?? 'Unidad');

/** Lo elegido o escrito en la unidad: si es una conocida ("mts", "horas"), esa; si no, queda como se escribió. */
export function alEscribirUnidad(i: Cantidad, texto: string): Cantidad {
  const t = texto.trim();
  const conocida = ESCRITA.find(([, re]) => re.test(t))?.[0];
  return conocida === undefined ? { ...alElegirUnidad(i, 'otro'), otra: t } : { ...alElegirUnidad(i, conocida), otra: '' };
}

/** Al elegir otra unidad se conserva lo cargado: las medidas pasan a m² ya multiplicadas. */
function alElegirUnidad(i: Cantidad, unidad: UnidadItem): Cantidad {
  if (unidad === i.unidad) return i;
  if (unidad === 'm') {
    const medidas = separarCantidad(i.cantidad);
    if (medidas?.unidad === 'm') return medidas;
    return { cantidad: /^\s*\d/.test(i.cantidad) ? aValor(i.cantidad) : '', largo: '', otra: '', unidad };
  }
  if (i.unidad !== 'm') return { ...i, unidad };
  const valor = unidad === 'm²' && i.cantidad && i.largo ? Number(i.cantidad) * Number(i.largo) : i.cantidad;
  return { cantidad: valor === '' ? '' : corto(valor), largo: '', otra: '', unidad };
}

/** La cantidad como se guarda y sale en el PDF: "4", "120 m²", "5 x 15 m = 75 m²". */
export function cantidadTexto({ cantidad, largo, otra, unidad }: Cantidad): string {
  if (unidad === 'm') {
    if (cantidad && largo) return `${corto(cantidad)} x ${corto(largo)} m = ${corto(Number(cantidad) * Number(largo))} m²`;
    const unaSola = cantidad || largo;
    return unaSola ? `${corto(unaSola)} m` : '';
  }
  const texto = cantidad.trim();
  if (!unidad) return texto;
  if (unidad === 'otro') return otra.trim() ? `${texto || '1'} ${otra.trim()}` : texto;
  const plural = (unidad === 'hora' || unidad === 'día') && cantidadNumerica(texto) !== 1 ? 's' : '';
  return `${texto || '1'} ${unidad}${plural}`;
}

/** Lo que da una multiplicación: ancho por largo, o medidas escritas en la cantidad ("3 x 10 x 12"). Si no hay, nada. */
export function resultadoMedidas(i: Cantidad): string | undefined {
  if (i.unidad === 'm') return i.cantidad && i.largo ? `= ${corto(Number(i.cantidad) * Number(i.largo))} m²` : undefined;
  return MEDIDAS.test(i.cantidad) ? `= ${corto(cantidadNumerica(i.cantidad))}` : undefined;
}

/** Subtotal del renglón, o null si no tiene importe. */
export function totalRenglon(i: ItemForm): number | null {
  if (i.unitario !== '') return Math.round(Number((Number(i.unitario) * cantidadNumerica(cantidadTexto(i)) * 100).toFixed(4))) / 100;
  return i.totalFijo ? Number(i.totalFijo) : null;
}

/** Los renglones de un presupuesto guardado. */
export function itemsDePresupuesto(p: Presupuesto): ItemForm[] {
  const items = p.items.map((i) => ({
    clave: i.id,
    ...(separarCantidad(i.cantidad ?? '') ?? { cantidad: i.cantidad ?? '', largo: '', otra: '', unidad: '' as const }),
    descripcion: i.descripcion,
    unitario: i.importeUnitario ?? '',
    totalFijo: i.importeUnitario ? undefined : (i.importe ?? undefined),
  }));
  return p.formaCotizar === 'SUPERFICIE' && p.superficie ? conSuperficie(items, p.superficie) : items;
}

/**
 * Presupuestos hechos cuando las medidas eran campos aparte: pasan a la descripción del primer ítem, y los
 * metros cuadrados y el precio por metro, a su cantidad e importe. El total no cambia.
 */
function conSuperficie(items: ItemForm[], s: Superficie): ItemForm[] {
  const metros = (v: string) => `${numeroCorto(v, 4)} m`;
  const medidas = [
    s.ancho && `ancho ${metros(s.ancho)}`,
    s.largo && `largo ${metros(s.largo)}`,
    s.alturaLateral && `altura lateral ${metros(s.alturaLateral)}`,
    s.alturaCumbrera && `altura en cumbrera ${metros(s.alturaCumbrera)}`,
  ].filter(Boolean);
  const texto = medidas.length ? `Medidas: ${medidas.join(', ')}.` : 'Superficie a cubrir.';
  const m2 = Number(s.metrosCuadrados) || Math.round(Number(s.ancho) * Number(s.largo) * 100) / 100;
  const cantidad = m2 ? numeroCorto(m2, 4) : '';
  const unidad = m2 ? 'm²' : '';
  const unitario = s.precioMetroCuadrado ?? '';
  const [primero, ...resto] = items;
  // Si el primer ítem ya tiene su cantidad, las medidas van en uno aparte.
  if (!primero || primero.cantidad.trim()) return [...items, nuevoItem(`<p>${texto}</p>`, unitario, cantidad, unidad)];
  return [{ ...primero, descripcion: medidas.length ? `${primero.descripcion}<p>${texto}</p>` : primero.descripcion, cantidad, largo: '', otra: '', unidad, unitario }, ...resto];
}
