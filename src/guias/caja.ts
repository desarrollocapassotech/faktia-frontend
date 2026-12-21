import { boton, campo, css, nombrado, tabla, tarjeta } from './localizar';
import type { GuiaModal, GuiaPantalla } from './tipos';

const enviar = css('button[type="submit"]');

/** La caja por turno: el día, el resumen y los cheques. */
export const GUIAS_CAJA: GuiaPantalla[] = [
  {
    id: 'caja-dia',
    ruta: '/caja',
    pasos: (e) => [
      {
        titulo: 'La caja del día',
        texto: e.esEmpleado ? 'Acá anotás todo lo que entra y sale mientras atendés.' : 'Acá se anota todo lo que entra y sale en cada turno.',
      },
      { titulo: 'El turno', texto: 'Elegí si es la mañana o la tarde. Ves lo de ese turno.', en: nombrado('Turno') },
      ...(e.esEmpleado ? [] : [{ titulo: 'Otro día', texto: 'Para mirar o corregir un día anterior, cambiá la fecha.', en: campo('Día') }]),
      { titulo: 'Cuánto hay', texto: 'Lo que entró, lo que salió y lo que queda en el turno.', en: tarjeta('Queda') },
      { titulo: 'Entró plata', texto: 'Una venta del mostrador, una transferencia o lo de un reparto: tocá acá.', en: boton('Cargar ingreso') },
      { titulo: 'Salió plata', texto: 'Un gasto o un pago a un proveedor: tocá acá.', en: boton('Cargar egreso') },
      { titulo: 'Lo cargado', texto: 'Si te equivocaste, con el lápiz lo corregís y con el tacho lo borrás.', en: tabla },
      ...(e.esEmpleado
        ? []
        : [
            { titulo: 'El resumen', texto: 'Cuánto entró y salió en la semana o en el mes, y a quién se le pagó.', en: boton('Resumen') },
            { titulo: 'Los cheques', texto: 'Los que tenés para cobrar y los que entregaste.', en: boton('Cheques') },
          ]),
    ],
  },
  {
    id: 'caja-resumen',
    ruta: '/caja/resumen',
    pasos: () => [
      { titulo: 'El resumen de la caja', texto: 'Todo lo que se cargó en la caja, sumado.' },
      { titulo: 'El período', texto: 'Elegí qué días querés ver.', en: nombrado('Período') },
      { titulo: 'Los totales', texto: 'Lo que entró, lo que salió y lo que quedó.', en: tarjeta('Quedó') },
      { titulo: 'De dónde entró', texto: 'Separado en mostrador, transferencias y repartos.', en: tarjeta('De dónde entró') },
      { titulo: 'En qué se fue', texto: 'Gastos y pagos a proveedores.', en: tarjeta('En qué se fue') },
      { titulo: 'Los cheques', texto: 'Cuánto hay en cartera y cuáles se cobran o se debitan en los próximos días.', en: tarjeta('Cheques') },
      { titulo: 'Día por día', texto: 'Cómo cerró cada día, con la mañana y la tarde.', en: tarjeta('Día por día') },
    ],
  },
  {
    id: 'caja-cheques',
    ruta: '/caja/cheques',
    pasos: () => [
      { titulo: 'Tus cheques', texto: 'Los que entran por la caja quedan en la cartera; los que pagás salen de acá.' },
      { titulo: 'Cargar uno', texto: 'Para anotar un cheque que ya tenías antes de empezar.', en: boton('Cargar cheque') },
      { titulo: 'Cambiar el estado', texto: 'Cuando lo depositás o te lo rechazan, tocá el lápiz y cambiá el estado.', en: tabla },
    ],
  },
];

const datosCheque = [
  { titulo: 'El cheque', texto: 'El banco, el número y desde cuándo se puede cobrar.', en: campo('Banco') },
  { titulo: 'Desde cuándo se cobra', texto: 'La fecha que dice el cheque para cobrarlo.', en: campo('Fecha de pago') },
];

export const GUIAS_MODALES_CAJA: GuiaModal[] = [
  {
    id: 'modal-caja-movimiento',
    modal: /^(Cargar|Editar) (ingreso|egreso)$/,
    pasos: () => [
      { titulo: 'Anotar en la caja', texto: 'Completá lo que pasó y tocá Guardar.' },
      { titulo: 'Qué fue', texto: 'Elegí de dónde vino o en qué se fue la plata.', en: css('[role="radiogroup"]') },
      { titulo: 'Cuánto', texto: 'La plata que entró o salió.', en: campo('Importe') },
      { titulo: 'El turno', texto: 'Se completa solo con el de ahora. Cambialo si hace falta.', en: nombrado('Turno') },
      { titulo: 'Cómo', texto: 'Efectivo, transferencia o cheque.', en: campo('Cómo') },
      { titulo: 'A qué proveedor', texto: 'Si le pagaste a un proveedor, elegilo de la lista.', en: campo('Proveedor') },
      ...datosCheque,
      { titulo: 'Listo', texto: 'Tocá acá y queda anotado.', en: enviar },
    ],
  },
  {
    id: 'modal-cheque',
    modal: /^(Cargar|Editar) cheque$/,
    pasos: () => [
      { titulo: 'El cheque', texto: 'Anotá sus datos como figuran en el papel.' },
      ...datosCheque,
      { titulo: 'El estado', texto: 'En cartera mientras lo tenés; depositado cuando lo llevaste al banco.', en: campo('Estado') },
      { titulo: 'Listo', texto: 'Tocá acá para guardarlo.', en: enviar },
    ],
  },
];
