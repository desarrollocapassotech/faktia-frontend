/** Un pago de la forma de pago del presupuesto, mientras se edita. */
export interface ParteForm {
  clave: string;
  descripcion: string;
  porcentaje: string;
}

export const nuevaParte = (descripcion = '', porcentaje = ''): ParteForm => ({ clave: crypto.randomUUID(), descripcion, porcentaje });

/** Suma de los porcentajes, redondeada a centésimos. */
export const sumaPartes = (partes: ParteForm[]) => Math.round(partes.reduce((s, p) => s + (Number(p.porcentaje) || 0), 0) * 100) / 100;
