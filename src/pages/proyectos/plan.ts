// Plan de pagos de un proyecto: hitos editables y lo que se manda al backend.

export interface HitoEditable {
  /** Hito guardado; sin id, es nuevo. */
  id?: string;
  clave: string;
  descripcion: string;
  importe: string;
  /**
   * Porcentaje del acordado, si se cargó así (o quedó fijado al cambiar el acordado). Sin él, se muestra
   * el que sale del importe. Al cambiar el acordado, el importe se recalcula con este porcentaje.
   */
  porcentaje?: string;
  fechaVencimiento: string;
  /** Con cobros: solo cambian descripción y vencimiento. */
  bloqueado?: boolean;
}

let contador = 0;
export const nuevoHito = (descripcion = '', importe = '', porcentaje?: string): HitoEditable => ({
  clave: `h${++contador}`,
  descripcion,
  importe,
  ...(porcentaje ? { porcentaje } : {}),
  fechaVencimiento: '',
});

export function sumaHitos(hitos: HitoEditable[]): number {
  return hitos.reduce((s, h) => s + (Number(h.importe) || 0), 0);
}

const redondear = (n: number, decimales: number) => {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
};
const texto = (n: number, decimales: number) => String(redondear(n, decimales));

/** El porcentaje del acordado que se muestra: el cargado o el que sale del importe. */
export function porcentajeDe(h: HitoEditable, acordado: number): string {
  if (h.porcentaje !== undefined) return h.porcentaje;
  const importe = Number(h.importe);
  return acordado > 0 && importe > 0 ? texto((importe / acordado) * 100, 2) : '';
}

export const importeDePorcentaje = (acordado: number, porcentaje: string | number) => texto((acordado * Number(porcentaje)) / 100, 2);

/**
 * Si los porcentajes completan el 100 %, el último hito editable se queda con la diferencia de
 * redondeo: los hitos suman exacto el acordado.
 */
function cerrarRedondeo(hitos: HitoEditable[], acordado: number): HitoEditable[] {
  const pct = hitos.reduce((s, h) => s + Number(porcentajeDe(h, acordado) || 0), 0);
  const ultimo = hitos.map((h) => !h.bloqueado).lastIndexOf(true);
  if (ultimo < 0 || Math.abs(pct - 100) > 0.05) return hitos;
  const otros = hitos.reduce((s, h, i) => (i === ultimo ? s : s + (Number(h.importe) || 0)), 0);
  const resto = redondear(acordado - otros, 2);
  return resto > 0 ? hitos.map((h, i) => (i === ultimo ? { ...h, importe: String(resto) } : h)) : hitos;
}

/** Al cambiar el acordado, los hitos sin cobros mantienen su porcentaje y se recalcula el importe. */
export function reescalar(hitos: HitoEditable[], acordadoViejo: string, acordadoNuevo: string): HitoEditable[] {
  const viejo = Number(acordadoViejo) || 0;
  const nuevo = Number(acordadoNuevo) || 0;
  if (!nuevo || viejo === nuevo) return hitos;
  const conPct = hitos.map((h) => {
    if (h.bloqueado) return h;
    const porcentaje = h.porcentaje ?? (viejo > 0 && Number(h.importe) > 0 ? texto((Number(h.importe) / viejo) * 100, 2) : undefined);
    return porcentaje === undefined ? h : { ...h, porcentaje, importe: importeDePorcentaje(nuevo, porcentaje) };
  });
  return cerrarRedondeo(conPct, nuevo);
}

/** Cambia el porcentaje de un hito y recalcula su importe. */
export function conPorcentaje(hitos: HitoEditable[], clave: string, porcentaje: string, acordado: number): HitoEditable[] {
  const cambiados = hitos.map((h) => (h.clave === clave ? { ...h, porcentaje, importe: porcentaje && acordado > 0 ? importeDePorcentaje(acordado, porcentaje) : h.importe } : h));
  return cerrarRedondeo(cambiados, acordado);
}

/** Formas de pago de un toque. Los porcentajes suman 100. */
export const PLANTILLAS_PLAN: Array<{ nombre: string; partes: Array<[string, number]> }> = [
  { nombre: '50% y 50%', partes: [['Anticipo', 50], ['Al terminar', 50]] },
  { nombre: '15% + avance + 15%', partes: [['Anticipo', 15], ['Según avance de obra', 70], ['Al terminar', 15]] },
  { nombre: 'Un solo pago', partes: [['Al terminar', 100]] },
];

export function hitosDePlantilla(partes: Array<[string, number]>, acordado: number): HitoEditable[] {
  const hitos = partes.map(([descripcion, porcentaje]) => nuevoHito(descripcion, acordado > 0 ? importeDePorcentaje(acordado, porcentaje) : '', String(porcentaje)));
  return acordado > 0 ? cerrarRedondeo(hitos, acordado) : hitos;
}

/** Lo que se manda al backend (PUT /proyectos/:id/plan o el alta). */
export function hitosParaEnviar(hitos: HitoEditable[]) {
  return hitos
    .filter((h) => h.descripcion.trim() || Number(h.importe))
    .map((h) => ({
      ...(h.id ? { id: h.id } : {}),
      descripcion: h.descripcion.trim(),
      importe: Number(h.importe).toFixed(2),
      fechaVencimiento: h.fechaVencimiento || null,
      porCertificacion: false,
    }));
}
