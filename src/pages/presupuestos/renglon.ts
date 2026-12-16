import { leerNumero, numeroCorto } from '@/lib/numeros';
import type { Presupuesto, Superficie } from '@/lib/tipos';

/** Un renglón del presupuesto mientras se edita. */
export interface ItemForm {
  clave: string;
  descripcion: string;
  cantidad: string;
  unitario: string;
  /** Total de un presupuesto viejo que no da justo por la cantidad: vale hasta que se cargue el importe unitario. */
  totalFijo?: string;
}

let n = 0;
export const nuevoItem = (descripcion = '', unitario = '', cantidad = ''): ItemForm => ({ clave: `i${++n}`, cantidad, descripcion, unitario });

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

/** Lo que da una cantidad escrita como medidas: "10 x 12 m" → "= 120 m²". Si no son medidas, nada. */
export function resultadoMedidas(cantidad: string): string | undefined {
  const medidas = MEDIDAS.exec(cantidad)?.[0];
  if (!medidas) return undefined;
  const enMetros = medidas.match(/\d[\d.,]*/g)!.length === 2 && /^\s*(m|mts?|metros?)?\.?\s*$/i.test(cantidad.slice(medidas.length));
  return `= ${numeroCorto(cantidadNumerica(cantidad), 4)}${enMetros ? ' m²' : ''}`;
}

/** Importe total del renglón, o null si no tiene importe. */
export function totalRenglon(i: ItemForm): number | null {
  if (i.unitario !== '') return Math.round(Number((Number(i.unitario) * cantidadNumerica(i.cantidad) * 100).toFixed(4))) / 100;
  return i.totalFijo ? Number(i.totalFijo) : null;
}

/** Los renglones de un presupuesto guardado. */
export function itemsDePresupuesto(p: Presupuesto): ItemForm[] {
  const items = p.items.map((i) => ({
    clave: i.id,
    cantidad: i.cantidad ?? '',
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
  const cantidad = m2 ? `${numeroCorto(m2, 4)} m²` : '';
  const unitario = s.precioMetroCuadrado ?? '';
  const [primero, ...resto] = items;
  // Si el primer ítem ya tiene su cantidad, las medidas van en uno aparte.
  if (!primero || primero.cantidad.trim()) return [...items, nuevoItem(`<p>${texto}</p>`, unitario, cantidad)];
  return [{ ...primero, descripcion: medidas.length ? `${primero.descripcion}<p>${texto}</p>` : primero.descripcion, cantidad, unitario }, ...resto];
}
