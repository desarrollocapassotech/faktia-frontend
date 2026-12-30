import { boton, campo, css, nombrado, pestanaElegida, primero, tabla, tarjeta } from './localizar';
import type { GuiaPantalla, PasoGuia } from './tipos';

const camposCliente: PasoGuia[] = [
  { titulo: 'El documento', texto: 'Elegí si vas a poner el CUIT o el DNI, y escribí el número.', en: campo('Tipo de documento') },
  { titulo: 'Completar solo', texto: 'Con el número escrito, tocá acá: buscamos el nombre y los datos por vos.', en: boton('Buscar en padrón') },
  { titulo: 'El nombre', texto: 'El nombre de la persona o de la empresa.', en: campo('Razón social') },
  { titulo: 'El IVA', texto: 'Si es una persona común, elegí Consumidor final. Si es una empresa, preguntale.', en: campo('Condición frente al IVA') },
  { titulo: 'El correo electrónico', texto: 'Ponelo si después le vas a mandar cosas por ahí.', en: campo('Correo electrónico') },
  { titulo: 'Cuántos días tiene para pagar', texto: 'Si siempre le das, por ejemplo, 30 días, poné 30. Si no, dejalo vacío.', en: campo('Días para el vencimiento') },
];

/** Clientes, cuenta corriente y comprobantes. */
export const GUIAS_COBRANZAS: GuiaPantalla[] = [
  {
    id: 'clientes',
    ruta: '/clientes',
    pasos: () => [
      { titulo: 'Tus clientes', texto: 'Acá están los datos de todos tus clientes.' },
      { titulo: 'Clientes y proveedores', texto: 'Están juntos en Contactos. Con estas pestañas pasás de unos a otros.', en: css('[role="tablist"][aria-label="Contactos"]') },
      { titulo: 'Agregar uno', texto: 'Tocá acá para cargar un cliente nuevo.', en: boton('Nuevo cliente') },
      { titulo: 'Buscar', texto: 'Escribí el nombre o el CUIT.', en: css('input[type="search"]') },
      { titulo: 'La lista', texto: 'Tocá un cliente para ver todo lo suyo. Con el lápiz cambiás sus datos.', en: tabla },
    ],
  },
  {
    id: 'cliente-nuevo',
    ruta: '/clientes/nuevo',
    pasos: () => [
      { titulo: 'Cargar un cliente', texto: 'Lo cargás una sola vez. Después lo elegís de una lista.' },
      ...camposCliente,
      { titulo: 'Guardar', texto: 'Cuando esté, tocá acá.', en: css('button[type="submit"]') },
    ],
  },
  {
    id: 'cliente-editar',
    ruta: '/clientes/:id/editar',
    pasos: () => [
      { titulo: 'Cambiar los datos', texto: 'Corregí lo que haga falta.' },
      ...camposCliente,
      { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: css('button[type="submit"]') },
    ],
  },
  {
    id: 'cliente',
    ruta: '/clientes/:id',
    pasos: (e) => [
      { titulo: 'Todo sobre este cliente', texto: e.esEmpleado ? 'Sus datos, para tenerlos a mano.' : 'Sus datos y lo que hiciste con él, en una sola pantalla.' },
      { titulo: 'Ver cuánto te debe', texto: 'Tocá acá para ver su cuenta.', en: boton('Cuenta corriente') },
      { titulo: 'Cambiar sus datos', texto: 'Si cambió el correo electrónico o el domicilio, tocá acá.', en: boton('Editar') },
      { titulo: e.etiquetaPlural, texto: 'Los trabajos de este cliente. Tocá uno para abrirlo.', en: tarjeta(e.etiquetaPlural) },
      { titulo: 'Sus presupuestos', texto: 'Los precios que le pasaste.', en: tarjeta('Presupuestos') },
      { titulo: 'Sus comprobantes', texto: e.tiene('comprobantes') ? 'Las últimas facturas que le hiciste.' : 'Los últimos recibos que le hiciste.', en: tarjeta('Últimos comprobantes') },
    ],
  },
  {
    id: 'cuenta-proveedores',
    ruta: '/cuenta-corriente',
    cuando: () => pestanaElegida('Proveedores'),
    pasos: () => [
      { titulo: 'A quién le debés', texto: 'Acá ves cuánta plata les debés a tus proveedores y cuándo hay que pagarles.' },
      { titulo: 'Por pagar', texto: 'Es todo lo que debés, sumado.', en: tarjeta('Por pagar') },
      { titulo: 'Vencido', texto: 'Es lo que ya tendrías que haber pagado.', en: tarjeta('Vencido') },
      { titulo: 'Lo que viene', texto: 'Es lo que tenés que pagar en estos días.', en: tarjeta('Vence en') },
      { titulo: 'Qué pagar primero', texto: 'Acá están las compras atrasadas y las que están por vencer.', en: tarjeta('Vencidos y por vencer') },
      { titulo: 'La cuenta de cada uno', texto: 'Tocá un proveedor para anotar lo que le compraste o lo que le pagaste.', en: tarjeta('Cuentas') },
    ],
  },
  {
    id: 'cuenta-corriente',
    ruta: '/cuenta-corriente',
    pasos: (e) => [
      { titulo: 'Quién te debe', texto: 'Acá ves cuánta plata te deben, quién y desde cuándo.' },
      ...(e.tiene('materiales') ? [{ titulo: 'Clientes o proveedores', texto: 'Elegí si querés ver lo que te deben o lo que debés vos.', en: css('[role="tablist"]') }] : []),
      ...(e.tiene('comprobantes') || e.tiene('recibos')
        ? [{ titulo: 'Tus facturas y recibos', texto: 'Están acá adentro. Tocá para verlos todos o hacer uno nuevo.', en: css('[role="tab"]:last-child') }]
        : []),
      { titulo: 'Por cobrar', texto: 'Es todo lo que te deben, sumado.', en: tarjeta('Por cobrar') },
      { titulo: 'Vencido', texto: 'Es lo que ya te tendrían que haber pagado.', en: tarjeta('Vencido') },
      { titulo: 'Lo que viene', texto: 'Es lo que te tienen que pagar en estos días.', en: tarjeta('Vence en') },
      { titulo: 'A quién reclamarle', texto: 'Acá están los atrasados y los que están por vencer.', en: tarjeta('Vencidos y por vencer') },
      { titulo: 'La cuenta de cada uno', texto: 'Tocá un cliente para ver qué te debe y qué te pagó.', en: tarjeta('Cuentas') },
    ],
  },
  {
    id: 'cuenta-proveedor',
    ruta: '/cuenta-corriente/proveedores/:proveedorId',
    pasos: () => [
      { titulo: 'La cuenta de un proveedor', texto: 'Es como un cuaderno: de un lado lo que le compraste, del otro lo que le pagaste.' },
      { titulo: 'Cuánto le debés', texto: 'Este es el total de hoy.', en: tarjeta('Saldo en') },
      { titulo: 'Cuando le comprás', texto: 'Tocá acá para anotar la compra. También sirve para lo que ya le debías.', en: boton('Cargar compra') },
      { titulo: 'Cuando le pagás', texto: 'Tocá acá. El pago se descuenta solo de la compra más vieja.', en: boton('Registrar pago') },
      { titulo: 'El detalle', texto: 'Acá está todo lo anotado, con lo que falta pagar de cada compra.', en: tarjeta('Movimientos') },
    ],
  },
  {
    // Con una obra elegida (`?obra=`): lo de esa obra, con lo que tenía su pantalla propia.
    id: 'cuenta-obra',
    ruta: '/cuenta-corriente/:clienteId',
    cuando: () => new URLSearchParams(window.location.search).has('obra'),
    pasos: (e) => [
      { titulo: 'La plata de este trabajo', texto: 'Acá ves lo que acordaste, lo que te pagaron y lo que falta.' },
      { titulo: 'Sus trabajos', texto: 'Tocá otro para cambiar, o Toda la cuenta para ver todo junto.', en: nombrado(`Elegir ${e.etiquetaMin}`) },
      { titulo: 'Acordado', texto: 'Es el precio total del trabajo.', en: tarjeta('Acordado') },
      { titulo: 'Cobrado', texto: 'Es lo que ya te pagaron.', en: tarjeta('Cobrado') },
      { titulo: 'Falta cobrar', texto: 'Es lo que todavía te deben. Si hay algo atrasado, aparece en rojo.', en: tarjeta('Falta cobrar') },
      { titulo: 'Cuando te pagan', texto: 'Tocá acá cada vez que el cliente te da plata. Es el botón que más vas a usar.', en: boton('Cobrar') },
      { titulo: 'El plan de pagos', texto: 'Son las partes en que te van a pagar. Se van marcando solas a medida que cobrás.', en: tarjeta('Plan de pagos') },
      { titulo: 'Certificar', texto: 'Cuando avanzaste con una parte del trabajo, marcalo acá. Desde ahí ya la podés cobrar.', en: boton('Certificar') },
      { titulo: 'Trabajos de más', texto: 'Si el cliente pidió algo que no estaba en el precio, tocá Adicional. Se suma a lo que te debe.', en: tarjeta('Adicionales y facturas') },
      { titulo: 'Los pagos', texto: e.tiene('recibos') ? 'Acá queda cada pago, con su fecha y su recibo.' : 'Acá queda cada pago, con su fecha.', en: tarjeta('Entregas') },
      { titulo: 'Más opciones', texto: 'En los tres puntitos está lo que se usa poco: cambiar los datos, partir el pago en cuotas o hacer el listado de materiales.', en: boton('Más opciones') },
    ],
  },
  {
    id: 'cuenta-cliente',
    ruta: '/cuenta-corriente/:clienteId',
    pasos: (e) => [
      { titulo: 'La cuenta de un cliente', texto: 'Es como un cuaderno: de un lado lo que te debe, del otro lo que te pagó.' },
      ...(e.tiene('proyectos')
        ? [
            { titulo: 'Sus trabajos', texto: 'Cada trabajo tiene su botón. Tocalo para ver lo acordado, lo que te pagó y cobrar.', en: nombrado(`Elegir ${e.etiquetaMin}`) },
            { titulo: 'Un trabajo nuevo', texto: 'Se crea solo cuando aceptan un presupuesto. Si no hubo presupuesto, cargalo acá.', en: boton(`Nueva ${e.etiquetaMin}`) },
          ]
        : []),
      { titulo: 'Cuánto te debe', texto: 'Este es el total de hoy. Si dice "A favor del cliente", pagó de más.', en: tarjeta('Saldo en') },
      { titulo: 'Cuando te paga', texto: 'Tocá acá, o el botón de la factura que te pagó. El recibo se hace solo.', en: boton('Cobrar') },
      { titulo: 'Anotar a mano', texto: 'Sirve para una deuda vieja o un ajuste que no tiene factura ni recibo.', en: boton('Movimiento manual') },
      { titulo: 'El detalle', texto: 'En Debe está lo que suma a la deuda. En Haber, lo que te pagó.', en: tarjeta('Movimientos') },
      { titulo: 'Decir qué pagó', texto: 'Con este botón unís un pago con la deuda que cancela.', en: primero(boton('Aplicar un cobro'), boton('Imputar a un comprobante')) },
      { titulo: 'Cambiar la fecha', texto: 'Si le diste más tiempo para pagar, cambiala acá.', en: boton('Cambiar vencimiento') },
    ],
  },
  {
    id: 'comprobantes',
    ruta: '/comprobantes',
    pasos: (e) => [
      { titulo: 'Tus comprobantes', texto: e.tiene('comprobantes') ? 'Acá están todas las facturas y recibos que hiciste.' : 'Acá están todos los recibos que hiciste.' },
      { titulo: 'Hacer uno nuevo', texto: 'Tocá acá para empezar.', en: boton('Nuevo comprobante') },
      { titulo: 'Buscar por número', texto: 'Escribí el número que aparece en el papel.', en: campo('Número') },
      { titulo: 'Ver solo algunos', texto: 'Elegí un cliente, un tipo o unas fechas, y ves solo esos.', en: primero(campo('Cliente'), boton('Filtrar')) },
      { titulo: 'Lo que vale ante ARCA', texto: 'En Estado, elegí Válidos ante ARCA y ves solo las facturas y notas autorizadas, sin recibos ni pruebas.', en: campo('Estado') },
      { titulo: 'Para tu contador', texto: 'Baja un Excel con las facturas y notas válidas ante ARCA, con tu CUIT y el CAE. Usa los filtros que tengas puestos.', en: boton('Excel para el contador') },
      { titulo: 'La lista', texto: 'Tocá un renglón para abrirlo. Adentro tenés el PDF.', en: tabla },
    ],
  },
  // Nuevo comprobante es una sola ruta con varios pasos: se mira cuál está en pantalla.
  {
    id: 'comprobante-masivo',
    ruta: '/comprobantes/nuevo',
    cuando: () => Boolean(tarjeta('Planilla Excel')(document)),
    pasos: () => [
      { titulo: 'Muchas facturas de una vez', texto: 'Subís una planilla de Excel y hacemos las facturas por vos.' },
      { titulo: 'Subir la planilla', texto: 'Elegí la plantilla, que dice qué hay en cada columna, y después el archivo.', en: tarjeta('Planilla Excel') },
      { titulo: 'Leerla', texto: 'Tocá acá. Todavía no se factura nada: antes lo revisás.', en: boton('Importar planilla') },
      { titulo: 'Las anteriores', texto: 'Acá quedan las planillas que ya subiste.', en: tarjeta('Historial') },
    ],
  },
  {
    id: 'recibo-nuevo',
    ruta: '/comprobantes/nuevo',
    cuando: () => Boolean(boton('Crear recibo')(document)),
    pasos: () => [
      { titulo: 'Hacer un recibo', texto: 'Es el papel que dice que se pagó. Completás estos datos y sale el PDF.' },
      { titulo: 'Cobro o pago', texto: 'De cobro: te pagaron a vos. De pago: pagaste vos.', en: nombrado('Forma') },
      { titulo: 'El número', texto: 'Es el que sigue al último que hiciste. Se puede cambiar.', en: campo('Número') },
      { titulo: 'De quién es', texto: 'Elegí el cliente y sus datos se completan solos.', en: campo('Cliente') },
      { titulo: 'Quién paga', texto: 'Si no es un cliente guardado, escribí el nombre acá.', en: campo('Quién paga') },
      { titulo: 'A quién le pagás', texto: 'Escribí el nombre de la persona o la empresa.', en: campo('A quién le pagás') },
      { titulo: 'Qué facturas paga', texto: 'Marcá las que está pagando. Los importes se cargan solos.', en: tarjeta('Facturas que cancela') },
      { titulo: 'Por qué es la plata', texto: 'Escribí qué se paga y cuánto. Por ejemplo: "Anticipo del techo".', en: tarjeta('Conceptos') },
      { titulo: 'Cómo se pagó', texto: 'Efectivo, transferencia, cheque. Si no lo sabés, dejalo vacío.', en: campo('Medio de pago') },
      { titulo: 'Terminar', texto: 'Tocá acá y listo: ya tenés el recibo.', en: boton('Crear recibo') },
    ],
  },
  {
    id: 'factura-nueva',
    ruta: '/comprobantes/nuevo',
    cuando: () => Boolean(tarjeta('Datos del comprobante')(document)),
    pasos: () => [
      { titulo: 'Hacer una factura', texto: 'Completás los datos y la guardás. Todavía no se manda a ARCA: antes la revisás.' },
      { titulo: 'El cliente', texto: 'Elegí a quién le facturás. Si no está, abajo de la lista tocá Nuevo cliente.', en: campo('Cliente') },
      { titulo: 'La letra', texto: 'La elegimos sola según el cliente. Casi nunca hay que cambiarla.', en: primero(campo('Tipo'), campo('Letra')) },
      { titulo: 'Qué vendiste', texto: 'Elegí si son productos, servicios o las dos cosas.', en: campo('Concepto') },
      { titulo: 'El detalle', texto: 'Escribí qué vendiste, cuántos y el precio de cada uno.', en: tarjeta('Detalle') },
      { titulo: 'Agregar otra cosa', texto: 'Un renglón por cada cosa distinta.', en: boton('Agregar línea') },
      { titulo: 'Guardar', texto: 'Queda como borrador. En la pantalla siguiente la revisás y la emitís.', en: boton('Guardar borrador') },
    ],
  },
  {
    id: 'comprobante-nuevo',
    ruta: '/comprobantes/nuevo',
    pasos: () => [
      { titulo: '¿Qué querés hacer?', texto: 'Elegí una de las opciones tocándola.' },
      { titulo: 'Factura', texto: 'Es para cobrarle a un cliente algo que vendiste o hiciste.', en: boton('Factura') },
      { titulo: 'Recibo', texto: 'Es el papel que dice que alguien ya pagó.', en: boton('Recibo') },
      { titulo: 'Una sola', texto: 'Para hacer una factura. Es lo más común.', en: boton('Una sola') },
      { titulo: 'Masiva', texto: 'Para hacer muchas juntas desde una planilla de Excel.', en: boton('Masiva') },
      { titulo: 'De cobro', texto: 'Cuando te pagan a vos.', en: boton('De cobro') },
      { titulo: 'De pago', texto: 'Cuando le pagás vos a alguien, como un empleado o un proveedor.', en: boton('De pago') },
    ],
  },
  {
    id: 'importacion',
    ruta: '/comprobantes/importaciones/:id',
    pasos: () => [
      { titulo: 'Revisar la planilla', texto: 'Esto es lo que leímos de tu archivo. Mirá que esté bien antes de facturar.' },
      { titulo: 'Cómo salió', texto: 'Cuántos renglones están listos y cuántos tienen algo para corregir.', en: css('section') },
      { titulo: 'Los renglones', texto: 'Si uno tiene un error, acá te decimos qué le falta y lo corregís.', en: tarjeta('Ítems') },
      { titulo: 'Confirmar', texto: 'Cuando esté todo bien, tocá acá. Lo que quede con error no se factura.', en: boton('Confirmar') },
      { titulo: 'Hacer las facturas', texto: 'Quedan como borrador. Las revisás y las emitís desde Comprobantes.', en: boton('Generar borradores') },
      { titulo: 'Si te equivocaste de archivo', texto: 'Tocá acá para descartarla y empezar de nuevo.', en: boton('Descartar lote') },
    ],
  },
  {
    id: 'recibo',
    ruta: '/comprobantes/recibos/:id',
    pasos: () => [
      { titulo: 'Tu recibo', texto: 'Acá lo ves completo.' },
      { titulo: 'El papel', texto: 'Tocá acá para verlo, imprimirlo o mandarlo.', en: boton('Ver PDF') },
      { titulo: 'Por qué fue', texto: 'Lo que se pagó y el total.', en: tarjeta('Conceptos') },
      { titulo: 'Qué facturas pagó', texto: 'Las facturas que se cancelaron con este recibo.', en: tarjeta('Comprobantes que cancela') },
      { titulo: 'Si está mal', texto: 'Un recibo no se borra: se anula. Queda guardado, pero ya no cuenta.', en: boton('Anular') },
    ],
  },
  {
    id: 'comprobante-borrador',
    ruta: '/comprobantes/:id',
    cuando: () => Boolean(tarjeta('Datos del comprobante')(document)),
    pasos: () => [
      { titulo: 'Todavía no está emitida', texto: 'Podés cambiar lo que quieras antes de mandarla a ARCA.' },
      { titulo: 'Revisá los datos', texto: 'Fijate que el cliente y la fecha estén bien.', en: tarjeta('Datos del comprobante') },
      { titulo: 'Revisá el detalle', texto: 'Mirá qué se factura y el total.', en: tarjeta('Detalle') },
      { titulo: 'Guardar', texto: 'Si cambiaste algo, guardalo primero.', en: boton('Guardar cambios') },
      { titulo: 'Emitir', texto: 'Cuando esté todo bien, tocá acá. Ojo: una vez emitida no se puede cambiar.', en: primero(boton('Emitir'), boton('Reintentar emisión')) },
      { titulo: 'Si ya no la querés', texto: 'Mientras no esté emitida, la podés borrar.', en: boton('Eliminar borrador') },
    ],
  },
  {
    id: 'comprobante',
    ruta: '/comprobantes/:id',
    pasos: () => [
      { titulo: 'Un comprobante emitido', texto: 'Ya es oficial, por eso no se puede cambiar.' },
      { titulo: 'El PDF', texto: 'Tocá acá para bajarlo y mandárselo al cliente.', en: boton('Descargar PDF') },
      { titulo: 'Si hay que anularla o bajarla', texto: 'La nota de crédito resta: anula la factura o le baja el precio.', en: boton('Nota de crédito') },
      { titulo: 'Si hay que sumarle', texto: 'La nota de débito agrega plata, por ejemplo un recargo.', en: boton('Nota de débito') },
      { titulo: 'El detalle', texto: 'Lo que se facturó y el total.', en: tarjeta('Detalle') },
    ],
  },
];
