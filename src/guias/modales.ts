import { boton, campo, css, nombrado, primero } from './localizar';
import type { GuiaModal, PasoGuia } from './tipos';

const enviar = css('button[type="submit"]');
const guardar: PasoGuia = { titulo: 'Guardar', texto: 'Cuando esté, tocá acá.', en: enviar };

/** Los modales con algo para completar. Los que solo confirman ya dicen qué va a pasar. */
export const GUIAS_MODALES: GuiaModal[] = [
  {
    id: 'modal-item-frecuente',
    modal: /^(Nuevo|Editar) ítem$/,
    pasos: (e) => [
      { titulo: 'Qué trabajo es', texto: 'Escribilo como se lo explicarías al cliente. Sale así en el presupuesto.', en: nombrado('Descripción') },
      { titulo: 'Cuánto cobrás', texto: 'El precio de cada uno. Se pone solo cuando lo usás en un presupuesto.', en: campo('Importe unitario') },
      ...(e.tiene('materiales')
        ? [{ titulo: 'Qué materiales lleva', texto: 'Lo que usás por cada uno. Cuando hagas el listado de materiales de un presupuesto, se carga solo.', en: boton('Agregar material') }]
        : []),
      guardar,
    ],
  },
  {
    id: 'modal-aumentar-precios',
    modal: /^Actualizar precios$/,
    pasos: () => [
      { titulo: 'Cuánto aumentó', texto: 'Escribí el porcentaje. Para bajar, con el signo menos.', en: campo('Porcentaje') },
      { titulo: 'Qué precios', texto: 'Si tenés precios en pesos y en dólares, elegí cuáles cambian.', en: campo('Moneda') },
      { titulo: 'Listo', texto: 'Tocá acá. Los presupuestos que ya hiciste quedan igual.', en: enviar },
    ],
  },
  {
    id: 'modal-cobrar',
    modal: /^Cobrar a /,
    pasos: () => [
      { titulo: 'Qué te pagó', texto: 'Marcá la obra, las facturas o el presupuesto que te pagó.', en: nombrado('Qué paga') },
      { titulo: 'Cuánto', texto: 'Ya viene cargado. Si te pagó una parte o una seña, cambialo.', en: campo('Importe') },
      { titulo: 'Si paga en otra moneda', texto: 'Tocá Pesos o Dólares. El dólar viene cargado (el oficial al medio) y lo podés cambiar.', en: nombrado('Paga en') },
      { titulo: 'Cómo te pagó', texto: 'Tocá uno. Es opcional.', en: css('[data-campo="Cómo pagó"]') },
      { titulo: 'El recibo', texto: 'Dejalo marcado para que se haga solo. Sacalo si es un cobro viejo o ya tiene su recibo.', en: campo('Generar el recibo') },
      { titulo: 'Listo', texto: 'Tocá acá y queda anotado en la cuenta.', en: enviar },
    ],
  },
  {
    id: 'modal-entrega',
    modal: /^Cobrar · /,
    pasos: () => [
      { titulo: 'Anotar un pago', texto: 'Cargá acá la plata que te dio el cliente.' },
      { titulo: 'Cuándo', texto: 'El día que te pagó.', en: campo('Fecha') },
      { titulo: 'Cómo te pagó', texto: 'Efectivo, transferencia, cheque.', en: campo('Medio de pago') },
      { titulo: 'En qué moneda', texto: 'Pesos o dólares, según lo que te dio.', en: campo('Moneda') },
      { titulo: 'Cuánto', texto: 'La plata que recibiste.', en: campo('Importe') },
      { titulo: 'Si pagó todo', texto: 'Marcá esto y se completa solo con lo que falta cobrar.', en: campo('Importe total') },
      { titulo: 'A cuánto tomaron el dólar', texto: 'Te pagó en otra moneda: poné el valor del dólar que usaron.', en: campo('Tipo de cambio') },
      { titulo: 'El recibo', texto: 'Dejalo marcado para que se haga solo. Sacalo si es un pago viejo.', en: campo('Generar el recibo') },
      { titulo: 'Listo', texto: 'Tocá acá y queda anotado.', en: enviar },
    ],
  },
  {
    id: 'modal-adicional',
    modal: /^Sumar adicional$/,
    pasos: () => [
      { titulo: 'Un trabajo de más', texto: 'Es para lo que el cliente pidió después y no estaba en el precio.' },
      { titulo: 'Qué es', texto: 'Por ejemplo: "Portón extra".', en: campo('Concepto') },
      { titulo: 'Cuánto sale', texto: 'Se suma a lo que te debe.', en: campo('Importe') },
      guardar,
    ],
  },
  {
    id: 'modal-plan',
    modal: /^Monto acordado y plan de pagos$/,
    pasos: () => [
      { titulo: 'El precio y los pagos', texto: 'Cuánto acordaste y en cuántas partes te lo van a pagar.' },
      { titulo: 'El total', texto: 'El precio de todo el trabajo.', en: campo('Monto acordado') },
      { titulo: 'Agregar una parte', texto: 'Un hito es una parte del pago. Entre todos tienen que dar el total.', en: boton('Agregar hito') },
      guardar,
    ],
  },
  {
    id: 'modal-datos-proyecto',
    modal: /^Editar datos$/,
    pasos: () => [
      { titulo: 'Cambiar los datos', texto: 'Corregí lo que haga falta de este trabajo.' },
      { titulo: 'En qué está', texto: 'No hace falta tocarlo. Sirve para archivar un trabajo que se canceló o que ya no querés ver en la cuenta.', en: campo('Estado') },
      { titulo: 'El IVA', texto: 'Elegí si al precio se le suma el IVA o si ya está incluido.', en: campo('IVA') },
      guardar,
    ],
  },
  {
    id: 'modal-crear-proyecto',
    modal: /^Crear /,
    pasos: () => [
      { titulo: 'Empezar el trabajo', texto: 'El cliente y el precio ya vienen del presupuesto.' },
      { titulo: 'El nombre', texto: 'Poné uno que reconozcas fácil.', en: campo('Nombre') },
      { titulo: 'Si te pagan por partes', texto: 'Agregá un hito por cada pago, por ejemplo el anticipo y el saldo al terminar. Si no, queda un solo pago.', en: boton('Agregar hito') },
      { titulo: 'Listo', texto: 'Tocá acá y ya podés anotar los pagos.', en: boton('Crear') },
    ],
  },
  {
    id: 'modal-compartir',
    modal: /^Compartir /,
    pasos: () => [
      { titulo: 'Mandárselo al cliente', texto: 'Elegí por dónde: WhatsApp o correo electrónico.' },
      { titulo: 'Por WhatsApp', texto: 'Tocá acá y elegí el contacto.', en: boton('Compartir por WhatsApp') },
      { titulo: 'Por correo electrónico', texto: 'Escribí la dirección del cliente. Le llega con el PDF.', en: campo('Para') },
      { titulo: 'Enviar', texto: 'Antes de mandarlo te preguntamos si estás de acuerdo.', en: boton('Enviar por correo electrónico') },
    ],
  },
  {
    id: 'modal-item',
    modal: /^(Nuevo|Editar) ítem$/,
    pasos: () => [
      { titulo: 'Un trabajo que repetís', texto: 'Lo escribís una vez y lo usás en todos los presupuestos.' },
      { titulo: 'La descripción', texto: 'Es lo que va a leer tu cliente en el presupuesto.' },
      { titulo: 'El precio', texto: 'Lo que cobrás por cada uno. Si todavía no lo sabés, dejalo vacío.', en: campo('Importe unitario') },
      guardar,
    ],
  },
  {
    id: 'modal-elegir-items',
    modal: /^Ítems frecuentes$/,
    pasos: () => [
      { titulo: 'Elegir', texto: 'Tocá los trabajos que van en este presupuesto. Se suman al final, con su precio.' },
      { titulo: 'Sumarlos', texto: 'Tocá acá cuando termines.', en: boton('Agregar') },
    ],
  },
  {
    id: 'modal-items',
    modal: /^Editar ítems frecuentes$/,
    pasos: () => [
      { titulo: 'Tus ítems frecuentes', texto: 'Son los que te ofrecemos cuando escribís la descripción de un ítem. Lo que ya cargaste no se pierde.' },
      { titulo: 'Agregar uno', texto: 'Tocá acá, escribí el trabajo y cuánto cobrás. Después aparece solo al escribirlo.', en: boton('Nuevo ítem') },
      { titulo: 'Cambiar uno', texto: 'Tocá el lápiz. Los presupuestos que ya hiciste quedan igual.', en: boton('Editar') },
    ],
  },
  {
    id: 'modal-observaciones',
    modal: /^Observaciones guardadas$/,
    pasos: () => [
      { titulo: 'Tus condiciones', texto: 'Son las que podés tildar en cada presupuesto. Lo que ya cargaste no se pierde.' },
      { titulo: 'Agregar una', texto: 'Tocá acá y escribila. Queda tildada en este presupuesto.', en: boton('Nueva observación') },
      { titulo: 'Cambiar una', texto: 'Tocá el lápiz. Los presupuestos ya guardados quedan igual.', en: boton('Editar') },
    ],
  },
  {
    id: 'modal-observacion',
    modal: /^(Nueva|Editar) observación$/,
    pasos: () => [
      { titulo: 'Una condición', texto: 'Algo que aclarás siempre, como la forma de pago o cuánto tardás.' },
      { titulo: 'Si cambia cada vez', texto: 'Donde va el dato que cambia, escribí {valor}. Por ejemplo: "Plazo de obra: {valor}".' },
      guardar,
    ],
  },
  {
    id: 'modal-movimiento',
    modal: /^(Movimiento manual|Editar movimiento)$/,
    pasos: () => [
      { titulo: 'Anotar a mano', texto: 'Para una deuda vieja o un ajuste. Los pagos del cliente van por Cobrar.' },
      { titulo: '¿Suma o resta?', texto: 'Debe: el cliente te debe más. Haber: te debe menos, por un ajuste a su favor.', en: campo('Tipo') },
      { titulo: 'Qué es', texto: 'Por ejemplo: "Saldo anterior".', en: campo('Concepto') },
      { titulo: 'Cuánto', texto: 'La plata de este movimiento.', en: campo('Importe') },
      { titulo: 'Hasta cuándo puede pagar', texto: 'Si no tiene fecha, dejalo vacío.', en: campo('Vencimiento') },
      guardar,
    ],
  },
  {
    id: 'modal-compra',
    modal: /^(Cargar|Editar) compra$/,
    pasos: () => [
      { titulo: 'Anotar una compra', texto: 'Suma a lo que le debés a este proveedor.' },
      { titulo: 'Cuánto', texto: 'El total de la compra.', en: campo('Importe') },
      { titulo: 'Hasta cuándo podés pagar', texto: 'Si no tiene fecha, dejalo vacío.', en: campo('Vencimiento') },
      { titulo: 'Qué es', texto: 'Por ejemplo: "Caños" o "Saldo anterior".', en: campo('Concepto') },
      { titulo: 'El número', texto: 'El de la factura o el remito, si lo tenés.', en: campo('Número de comprobante') },
      guardar,
    ],
  },
  {
    id: 'modal-pago-proveedor',
    modal: /^(Registrar|Editar) pago$/,
    pasos: () => [
      { titulo: 'Quién pagó', texto: 'Elegí si te pagaron a vos o si le pagaste a un proveedor.', en: nombrado('Quién pagó') },
      { titulo: 'De quién es', texto: 'Tocalo en la lista y cargás el importe.', en: css('ul') },
      { titulo: 'Anotar un pago', texto: 'Resta de lo que le debés. Se descuenta primero de la compra más vieja.', en: css('form') },
      { titulo: 'Cuánto', texto: 'La plata que le diste.', en: campo('Importe') },
      { titulo: 'Cuándo', texto: 'El día que le pagaste.', en: campo('Fecha') },
      guardar,
    ],
  },
  {
    id: 'modal-imputar',
    modal: /^(Imputar cobro|Aplicar un cobro)$/,
    pasos: () => [
      { titulo: 'Qué está pagando', texto: 'Acá unís un pago con la deuda que cancela.' },
      { titulo: 'Elegir', texto: 'Marcá el que corresponde.', en: css('ul') },
      { titulo: 'Cuánto', texto: 'Si paga solo una parte, poné cuánto.', en: campo('Importe a imputar') },
    ],
  },
  {
    id: 'modal-vencimiento',
    modal: /^Vencimiento de /,
    pasos: () => [
      { titulo: 'Cambiar la fecha', texto: 'Es hasta cuándo tiene para pagarte.' },
      { titulo: 'La fecha', texto: 'Si la dejás vacía, nunca figura como atrasado.', en: campo('Vence el') },
      guardar,
    ],
  },
  {
    id: 'modal-cliente',
    modal: /^(Nuevo|Editar) cliente$/,
    pasos: () => [
      { titulo: 'Los datos del cliente', texto: 'Se cargan una sola vez.' },
      { titulo: 'El documento', texto: 'Elegí CUIT o DNI y escribí el número.', en: campo('Tipo de documento') },
      { titulo: 'Completar solo', texto: 'Buscamos el nombre y los datos por vos.', en: boton('Buscar en padrón') },
      { titulo: 'El nombre', texto: 'El de la persona o la empresa.', en: campo('Razón social') },
      { titulo: 'El IVA', texto: 'Si es una persona común, elegí Consumidor final.', en: campo('Condición frente al IVA') },
      guardar,
    ],
  },
  {
    id: 'modal-material',
    modal: /^(Nuevo|Editar) material$/,
    pasos: () => [
      { titulo: 'Un material', texto: 'Lo cargás una vez y después lo elegís de la lista.' },
      { titulo: 'El nombre', texto: 'Con la medida, así no lo confundís. Por ejemplo: "Caño 40 x 40".', en: campo('Nombre') },
      { titulo: 'Una foto', texto: 'Tocá el cuadradito para sacarle o elegirle una foto. Sale en el PDF del listado.', en: primero(boton('Agregar foto'), boton('Cambiar foto')) },
      { titulo: 'Foto de internet', texto: 'Pegá la dirección de una imagen y tocá Ver. Si es la que querés, usala.', en: boton('Foto desde la web') },
      { titulo: 'En qué se mide', texto: 'Elegí de la lista o escribila: barras, metros, unidades.', en: campo('Unidad') },
      { titulo: 'Cuánto te sale', texto: 'Lo que pagás vos.', en: campo('Precio de costo') },
      { titulo: 'A cuánto lo vendés', texto: 'Lo que le cobrás al cliente.', en: campo('Precio de venta') },
      guardar,
    ],
  },
  {
    id: 'modal-proveedor',
    modal: /^Nuevo proveedor$/,
    pasos: () => [
      { titulo: 'Un proveedor', texto: 'Los datos del negocio donde comprás.' },
      { titulo: 'Completar solo', texto: 'Si tenés el CUIT, escribilo y tocá acá: buscamos el nombre por vos.', en: boton('Buscar en padrón') },
      { titulo: 'El nombre', texto: 'Con esto ya alcanza. El resto es por si lo querés tener a mano.', en: campo('Nombre o razón social') },
      guardar,
    ],
  },
  {
    id: 'modal-emitir',
    modal: /^Emitir /,
    pasos: () => [
      { titulo: 'El último paso', texto: 'Al emitir, se manda a ARCA y pasa a ser oficial.' },
      { titulo: 'Emitir', texto: 'Tocá acá si está todo bien. Después no se puede cambiar ni borrar.', en: primero(boton('Emitir'), boton('Reintentar')) },
    ],
  },
  {
    id: 'modal-nota',
    modal: /^Nueva nota de /i,
    pasos: () => [
      { titulo: 'Corregir una factura', texto: 'Como no se puede cambiar, se hace una nota. La de crédito resta y la de débito suma.' },
      { titulo: 'Por qué', texto: 'Escribí el motivo. Por ejemplo: "Error en el precio".', en: campo('Motivo') },
      { titulo: 'Crear', texto: 'Queda como borrador: la revisás antes de emitirla.', en: enviar },
    ],
  },
  {
    id: 'modal-usuario',
    modal: /^Agregar usuario$/,
    pasos: () => [
      { titulo: 'Darle acceso a alguien', texto: 'Al crearlo te mostramos una contraseña para pasarle.' },
      { titulo: 'Su correo electrónico', texto: 'Con este correo electrónico va a entrar.', en: campo('Correo electrónico') },
      { titulo: 'Crear', texto: 'Copiá la contraseña que aparece: se ve una sola vez.', en: boton('Crear usuario') },
    ],
  },
];
