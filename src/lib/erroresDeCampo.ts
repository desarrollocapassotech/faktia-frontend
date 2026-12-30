import { normalizarBusqueda } from './formato';

// Errores debajo de cada campo. Los que encuentra el navegador al enviar (falta completar, formato) los
// muestra el propio `Campo`. Los que llegan en una frase, del formulario o del servidor ("El CUIT no es
// válido."), se llevan acá a su campo por las palabras que usan. Si no se encuentra el campo, el error
// queda igual en el `AlertaError` del pie.

/** Avisa a un campo (`[data-campo]`) que tiene que mostrar un error. */
export const EVENTO_ERROR = 'fk-error-campo';
/** Avisa a un campo que cambió su valor (selectores con buscador, que no disparan `input`). */
export const EVENTO_CAMBIO = 'fk-cambio-campo';

export type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const fechaCorta = (ymd: string) => ymd.split('-').reverse().join('/');

/** Por qué un control no pasa la validación del navegador, en nuestras palabras. */
export function mensajeInvalido(c: Control): string {
  const v = c.validity;
  if (v.valueMissing) {
    if (c instanceof HTMLSelectElement || c.dataset.elegir !== undefined) return 'Elegí una opción.';
    return c.type === 'file' ? 'Elegí un archivo.' : 'Completá este campo.';
  }
  if (v.customError) return c.validationMessage;
  if (v.typeMismatch) return c.type === 'email' ? 'Escribí un correo electrónico válido.' : 'Escribí una dirección web completa, con https://';
  if (c instanceof HTMLInputElement) {
    if (v.tooShort) return `Tiene que tener al menos ${c.minLength} caracteres.`;
    if (v.rangeUnderflow) return c.type === 'date' ? `No puede ser anterior al ${fechaCorta(c.min)}.` : `Tiene que ser ${c.min} o más.`;
    if (v.rangeOverflow) return c.type === 'date' ? `No puede ser posterior al ${fechaCorta(c.max)}.` : `Tiene que ser ${c.max} o menos.`;
  }
  return 'Revisá este dato.';
}

/** Qué campo nombra cada error: las etiquetas posibles, por cómo empiezan. Gana la primera que esté en el formulario. */
const REGLAS: Array<[RegExp, string[]]> = [
  [/contrasena actual/, ['Contraseña actual']],
  [/contrasena/, ['Contraseña nueva', 'Contraseña']],
  [/email|correo/, ['Correo electrónico', 'Para']],
  [/cuit|dni|pasaporte|documento/, ['CUIT', 'Documento', 'Número']],
  // Caja: datos del cheque y el proveedor de un pago.
  [/banco/, ['Banco']],
  [/numero del cheque/, ['Número del cheque']],
  [/fecha de pago/, ['Fecha de pago']],
  [/cartera/, ['Cheque de la cartera']],
  [/proveedor/, ['Proveedor']],
  [/el detalle/, ['Detalle']],
  [/vigencia "hasta"|vigentehasta/, ['Vigente hasta']],
  [/vigentedesde/, ['Vigente desde']],
  [/periodo\.hasta|fechaserviciohasta/, ['Período hasta']],
  [/periodo/, ['Período desde', 'Período']],
  [/vencimiento/, ['Vencimiento', 'Válido hasta', 'Vence el']],
  [/monto ?acordado/, ['Monto acordado']],
  [/tipo ?de ?cambio|tipocambio/, ['Tipo de cambio', 'TC dólar']],
  [/importe total del presupuesto|importeglobal/, ['Importe total del presupuesto']],
  [/preciocosto/, ['Precio de costo', 'Importe unitario']],
  [/precioventa/, ['Precio de venta', 'Importe unitario']],
  [/precio|importe ?unitario/, ['Importe unitario', 'Precio']],
  [/cantidad/, ['Cantidad']],
  [/bonificacion/, ['Bonif']],
  [/alicuota/, ['IVA %', 'Alícuota']],
  [/unidad/, ['Unidad']],
  [/descripcion|al menos una? (item|concepto|linea)/, ['Descripción']],
  [/importe|total tiene que ser mayor/, ['Importe']],
  [/titulo/, ['Título']],
  [/motivo|por que se anula/, ['Motivo']],
  [/identificador/, ['Identificador']],
  [/razon social/, ['Razón social', 'Nombre o razón social']],
  [/punto de venta/, ['Punto de venta', 'Número']],
  [/con el numero|^numero/, ['Número']],
  [/al menos un material/, ['Material']],
  [/nombre|contraparte|quien (le )?pag/, ['Nombre', 'Quién paga', 'A quién le pagás']],
  [/concepto/, ['Concepto']],
  [/cliente/, ['Cliente']],
  [/fecha/, ['Fecha', 'Vencimiento']],
  [/texto/, ['Texto']],
];

/** "Línea 2: falta…" o, del servidor, "items.1.falta…": el renglón (desde 1) y lo que sigue. */
function separarFila(mensaje: string): { fila: string | null; resto: string } {
  const escrita = /^(?:línea|renglón|concepto|ítem|hito) (\d+): */i.exec(mensaje);
  if (escrita) return { fila: escrita[1], resto: mensaje.slice(escrita[0].length) };
  const anidada = /^\w+\.(\d+)\./.exec(mensaje);
  if (anidada) return { fila: String(Number(anidada[1]) + 1), resto: mensaje.slice(anidada[0].length) };
  return { fila: null, resto: mensaje };
}

/** Lo que se lee debajo del campo: sin el renglón y sin nombres internos ("fechaEmision debe…"). */
function paraElCampo(resto: string): string {
  if (/^[a-z][\w.]* (debe|must|should|inválid)/.test(resto)) return 'Revisá este dato.';
  return resto.charAt(0).toUpperCase() + resto.slice(1);
}

// En los textos con formato, antes del texto están los botones de negrita y color: no son lo que se completa.
const loQueSeCompleta = (campo: HTMLElement) =>
  campo.querySelector<HTMLElement>('[contenteditable]') ??
  campo.querySelector<HTMLElement>('input:enabled, select:enabled, textarea:enabled') ??
  campo.querySelector<HTMLElement>('button:enabled');

/** Lleva cada mensaje a su campo dentro de `raiz` (un formulario) y pone el foco en el primero. */
export function marcarErrores(raiz: ParentNode, mensajes: string[]) {
  const usados = new Set<HTMLElement>();
  for (const mensaje of mensajes) {
    const { fila, resto } = separarFila(mensaje);
    const texto = normalizarBusqueda(resto);
    // Usuario o contraseña incorrectos: no se sabe cuál de los dos.
    if (texto.includes('incorrect')) continue;
    const zona = (fila && raiz.querySelector(`[data-fila="${fila}"]`)) || raiz;
    const campos = Array.from(zona.querySelectorAll<HTMLElement>('[data-campo]')).filter((c) => !usados.has(c) && loQueSeCompleta(c));
    const campo = REGLAS.filter(([dice]) => dice.test(texto))
      .flatMap(([, etiquetas]) => etiquetas)
      .map((e) => campos.find((c) => normalizarBusqueda(c.dataset.campo ?? '').startsWith(normalizarBusqueda(e))))
      .find(Boolean);
    if (!campo) continue;
    // El foco va primero: al entrar, algunos campos avisan un cambio y borrarían el error.
    if (!usados.size) loQueSeCompleta(campo)?.focus();
    usados.add(campo);
    campo.dispatchEvent(new CustomEvent(EVENTO_ERROR, { detail: paraElCampo(resto) }));
  }
}
