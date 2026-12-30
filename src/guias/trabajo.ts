import { boton, campo, contenedorDe, css, dentroDe, filtros, nombrado, pestanaElegida, primero, tabla, tarjeta } from './localizar';
import type { GuiaPantalla, PasoGuia } from './tipos';

const guiaListado = (ruta: string): GuiaPantalla => ({
  id: 'listado',
  ruta,
  pasos: () => [
    { titulo: 'Una lista de materiales', texto: 'Anotás qué hace falta y cuánto. Después la sacás en PDF para pedir precio o comprar.' },
    { titulo: 'Para qué es', texto: 'Ponele un título y, si querés, decí para qué trabajo es.', en: campo('Título') },
    { titulo: 'Para quién es', texto: 'Para un cliente, sale con los precios de venta. Para un proveedor, es un pedido y sale sin precios, salvo que los escribas.', en: nombrado('¿Para quién es?') },
    { titulo: 'A quién', texto: 'Elegilo de la lista o crealo ahí mismo.', en: primero(campo('Cliente'), campo('Proveedor')) },
    { titulo: 'Los materiales', texto: 'En cada renglón va qué es y cuánto. Elegilo del catálogo. Si no está, lo creás ahí mismo o lo escribís a mano. Para tu cliente, el precio se completa solo.', en: nombrado('Renglones') },
    { titulo: 'Agregar otro', texto: 'Tocá acá por cada material que falte.', en: boton('Agregar renglón') },
    { titulo: 'Las fotos', texto: 'Si tus materiales tienen foto, salen en el PDF. Destildalo para sacarlas.', en: campo('Fotos en el PDF') },
    { titulo: 'Observaciones', texto: 'Aclaraciones que salen al final del PDF. Una por renglón.', en: campo('Observaciones') },
    { titulo: 'Ver cómo queda', texto: 'Abre el PDF tal como va a salir. Todavía no guarda nada.', en: boton('Vista previa') },
    { titulo: 'Guardar', texto: 'Cuando esté lista, tocá acá.', en: primero(boton('Guardar listado'), boton('Guardar cambios')) },
    { titulo: 'El PDF', texto: 'Tocá acá para verlo, imprimirlo o mandarlo.', en: boton('Ver PDF') },
  ],
});

/** Los datos, los ítems y las observaciones: en un presupuesto nuevo y, desde el "?" de cada tarjeta, en un borrador. */
const FORMULARIO_PRESUPUESTO: PasoGuia[] = [
  { titulo: 'Para quién es', texto: 'Elegí el cliente. Si todavía no lo tenés, abrí la lista y tocá Nuevo cliente: lo cargás sin salir de acá.', en: campo('Cliente') },
  { titulo: 'Qué trabajo es', texto: 'Un nombre corto para reconocerlo después, como "Cubierta de galpón". En Ubicación, dónde se hace.', en: campo('Descripción del trabajo') },
  { titulo: 'Hasta cuándo vale', texto: 'La fecha ya viene puesta. Pasado ese día, el presupuesto queda vencido.', en: campo('Válido hasta') },
  { titulo: 'Qué vas a hacer', texto: 'Escribí el trabajo como se lo explicarías al cliente. Si ya lo usaste antes, te lo ofrecemos para que lo toques.', en: nombrado('Descripción del ítem 1') },
  { titulo: 'En qué se mide', texto: 'Elegí de la lista o escribila. Con Metros, cargás el ancho y el largo, y nosotros calculamos los m². Las medidas salen en el PDF.', en: campo('Unidad') },
  { titulo: 'Cuánto es', texto: 'Cuántos son. Si lo dejás vacío, es uno.', en: primero(campo('Cantidad'), campo('Ancho')) },
  { titulo: 'Cuánto sale', texto: 'El precio de cada uno o de cada metro. Si lo dejás vacío, sale como incluido.', en: campo('Importe unitario') },
  { titulo: 'Un solo precio por todo', texto: 'Si no querés poner el precio de cada cosa, escribí acá el total.', en: campo('Importe total del presupuesto') },
  { titulo: 'Agregar otro trabajo', texto: 'Cada cosa que vas a hacer va en un ítem aparte.', en: boton('Agregar ítem') },
  { titulo: 'Tus ítems frecuentes', texto: 'Tocá acá, elegí los trabajos que ya cotizaste y se suman con su precio.', en: boton('Ítems frecuentes') },
  { titulo: 'Cambiarlos', texto: 'Lo que escribís en un ítem se guarda solo, con su precio. Con este lápiz creás uno, le cambiás el precio o lo quitás, sin perder lo que ya cargaste.', en: nombrado('Editar los ítems frecuentes') },
  { titulo: 'El IVA y el total', texto: 'Elegí qué decir del IVA y revisá el total.', en: nombrado('IVA y total') },
  { titulo: 'Cómo te paga', texto: 'Tocá una forma de pago o armala con porcentajes. Sale en el PDF con el importe de cada pago y, cuando el cliente acepta, el trabajo ya queda con esos pagos.', en: tarjeta('Forma de pago') },
  { titulo: 'Las notas', texto: 'Para aclarar algo solo en este presupuesto. Sale antes de las observaciones y no se guarda para otros presupuestos.', en: nombrado('Notas') },
  { titulo: 'Las observaciones', texto: 'Son las condiciones del trabajo, como la forma de pago o si incluye materiales. Las que tildás salen en el PDF, abajo del total. Las que no, el cliente no las ve.', en: nombrado('Lista de observaciones') },
  { titulo: 'Las que llevan un dato', texto: 'Algunas tienen un recuadro abajo, como el plazo de obra. Escribí ahí el dato de este trabajo: cambia solo en este presupuesto.', en: nombrado('Valor de') },
  { titulo: 'De dónde salen', texto: 'Están guardadas en Ítems frecuentes y aparecen en todos los presupuestos, así no las escribís cada vez. Con este lápiz creás una nueva, cambiás una o la quitás, sin perder lo que ya cargaste.', en: nombrado('Editar las observaciones guardadas') },
];

/** Obras (o como las llame la empresa), presupuestos y materiales. */
export const GUIAS_TRABAJO: GuiaPantalla[] = [
  {
    id: 'proyectos',
    ruta: '/proyectos',
    pasos: (e) => [
      { titulo: e.etiquetaPlural, texto: `Acá está cada ${e.etiquetaMin} con lo que acordaste, lo que te pagaron y lo que falta.` },
      { titulo: 'Agregar', texto: 'Tocá acá para cargar un trabajo: de quién es, cuánto acordaste y cómo te van a pagar.', en: boton(`Nueva ${e.etiquetaMin}`) },
      { titulo: 'Elegir cuáles ver', texto: 'Podés ver lo que está en curso, lo terminado o todo.', en: filtros('Estado') },
      { titulo: 'Buscar', texto: 'Escribí el nombre, el lugar o el cliente. La lista se achica sola.', en: nombrado('Buscar por') },
      { titulo: 'La lista', texto: 'Tocá un renglón para entrar. Ahí ves todo, hasta lo que falta cobrar.', en: tabla },
    ],
  },
  {
    id: 'proyecto-nuevo',
    ruta: '/proyectos/nuevo',
    pasos: (e) => [
      { titulo: 'Cargar un trabajo', texto: 'Son dos partes: de quién es y cuánta plata acordaste.' },
      { titulo: 'El cliente', texto: 'Elegilo de la lista. Si no está, abajo de la lista tocá Nuevo cliente y lo cargás acá mismo.', en: campo('Cliente') },
      { titulo: 'El nombre', texto: 'Poné uno que reconozcas fácil. Por ejemplo: "Techo de Juan".', en: campo('Nombre') },
      { titulo: 'La moneda', texto: 'Elegí si lo acordaste en pesos o en dólares.', en: campo('Moneda') },
      { titulo: 'Cuánto acordaste', texto: 'Poné el precio total del trabajo.', en: campo('Monto acordado') },
      { titulo: 'En cuántas partes te pagan', texto: 'Si te pagan por partes, armalas acá: el anticipo, un avance y el final. Si no, dejalo como está.', en: tarjeta('Monto acordado') },
      { titulo: 'Guardar', texto: 'Cuando esté todo, tocá acá.', en: boton(`Crear ${e.etiquetaMin}`) },
    ],
  },
  {
    id: 'proyecto',
    ruta: '/proyectos/:id',
    pasos: (e) => [
      { titulo: 'La plata de este trabajo', texto: 'Acá ves lo que acordaste, lo que te pagaron y lo que falta.' },
      { titulo: 'Acordado', texto: 'Es el precio total del trabajo.', en: tarjeta('Acordado') },
      { titulo: 'Cobrado', texto: 'Es lo que ya te pagaron.', en: tarjeta('Cobrado') },
      { titulo: 'Falta cobrar', texto: 'Es lo que todavía te deben. Si hay algo atrasado, aparece en rojo.', en: tarjeta('Falta cobrar') },
      { titulo: 'Cuando te pagan', texto: 'Tocá acá cada vez que el cliente te da plata. Es el botón que más vas a usar.', en: boton('Cobrar') },
      { titulo: 'El plan de pagos', texto: 'Aparece si el precio se paga en partes. Se van marcando solas a medida que cobrás.', en: tarjeta('Plan de pagos') },
      { titulo: 'Trabajos de más', texto: 'Lo que el cliente pidió después y no estaba en el precio. Se suma desde los tres puntitos.', en: tarjeta('Adicionales y facturas') },
      { titulo: 'Los pagos', texto: e.tiene('recibos') ? 'Acá queda cada pago, con su fecha y su recibo.' : 'Acá queda cada pago, con su fecha.', en: tarjeta('Entregas') },
      { titulo: 'Más opciones', texto: 'En los tres puntitos está lo que se usa poco: el plan de pagos, sumar un adicional, cambiar los datos o hacer el listado de materiales.', en: boton('Más opciones') },
    ],
  },
  {
    id: 'presupuestos',
    ruta: '/presupuestos',
    pasos: () => [
      { titulo: 'Los presupuestos', texto: 'Acá están todos los precios que pasaste y en qué quedó cada uno.' },
      { titulo: 'Hacer uno nuevo', texto: 'Tocá acá para armar un presupuesto.', en: boton('Nuevo presupuesto') },
      { titulo: 'Ítems frecuentes', texto: 'Ahí quedan guardados los trabajos que vas cotizando, así no los escribís de nuevo.', en: boton('Ítems frecuentes') },
      { titulo: 'En qué quedaron', texto: 'Borrador: todavía no lo mandaste. Enviado: esperás respuesta. Aceptado: te dijeron que sí.', en: filtros('Estado') },
      { titulo: 'Buscar', texto: 'Escribí el cliente, el trabajo o el número.', en: nombrado('Buscar por') },
      { titulo: 'La lista', texto: 'Tocá un renglón para abrirlo.', en: tabla },
    ],
  },
  {
    id: 'presupuesto-nuevo',
    ruta: '/presupuestos/nuevo',
    pasos: () => [
      { titulo: 'Armar un presupuesto', texto: 'Completás de arriba hacia abajo y guardás. Al final te queda un PDF para mandar.' },
      ...FORMULARIO_PRESUPUESTO,
      { titulo: 'Ver cómo queda', texto: 'Abre el PDF tal como lo va a recibir tu cliente. Todavía no guarda nada.', en: boton('Vista previa') },
      { titulo: 'Guardar', texto: 'Tocá acá. Después lo podés mandar.', en: boton('Guardar presupuesto') },
    ],
  },
  {
    id: 'presupuesto-biblioteca',
    ruta: '/presupuestos/frecuentes',
    pasos: () => [
      { titulo: 'Tus ítems frecuentes', texto: 'Lo que escribís en un presupuesto se guarda solo acá, con su precio. Lo escribís una vez y lo usás siempre.' },
      { titulo: 'Empezar con ejemplos', texto: 'Este botón carga textos ya hechos para que no arranques de cero.', en: boton('Cargar ejemplos') },
      { titulo: 'Dos partes', texto: 'Los ítems son trabajos que hacés seguido. Las observaciones son condiciones, como la forma de pago.', en: nombrado('Ítems frecuentes') },
      { titulo: 'Agregar un trabajo', texto: 'Tocá acá, escribí en qué consiste y cuánto cobrás cada uno.', en: boton('Nuevo ítem') },
      { titulo: 'Si aumentaste', texto: 'Subí todos los precios de una vez: escribís el porcentaje y listo. Los presupuestos que ya hiciste no cambian.', en: boton('Actualizar precios') },
      { titulo: 'Agregar una condición', texto: 'Tocá acá y escribila. Después la marcás en cada presupuesto.', en: boton('Nueva observación') },
      { titulo: 'Cambiar algo', texto: 'Tocá el lápiz. Los presupuestos que ya hiciste quedan igual.', en: boton('Editar') },
    ],
  },
  {
    id: 'presupuesto',
    ruta: '/presupuestos/:id',
    deTarjetas: (raiz) => (boton('Guardar cambios')(raiz) ? FORMULARIO_PRESUPUESTO : []),
    pasos: (e) => [
      { titulo: 'Tu presupuesto', texto: 'Desde acá lo mirás, lo mandás y anotás qué te contestó el cliente.' },
      { titulo: 'Verlo', texto: 'Así lo va a recibir el cliente. Miralo antes de mandarlo.', en: boton('Ver PDF') },
      { titulo: 'Mandarlo', texto: 'Lo mandás por WhatsApp o por correo electrónico, y queda marcado como enviado.', en: primero(boton('Mandar al cliente'), boton('Compartir')) },
      { titulo: 'Si ya lo mandaste por otro lado', texto: 'Tocá acá para acordarte de que estás esperando respuesta.', en: boton('Ya se lo mandé') },
      { titulo: 'Te dijo que sí', texto: e.tiene('proyectos') ? 'Tocá Aceptado. El trabajo se crea solo, con este precio, para seguir los pagos.' : 'Tocá Aceptado.', en: boton('Aceptado') },
      { titulo: 'Te dijo que no', texto: 'Tocá Rechazado. No se borra: queda guardado.', en: boton('Rechazado') },
      { titulo: 'Empezar el trabajo', texto: 'Con esto seguís los pagos. El precio y el cliente pasan solos.', en: boton(`Crear ${e.etiquetaMin}`) },
      { titulo: 'Cuando te pagan', texto: 'Tocá acá y anotá lo que te dio el cliente.', en: boton('Cobrar') },
      { titulo: 'Ver el trabajo', texto: e.tiene('cuenta-corriente') ? 'Te lleva a la cuenta del cliente, con este trabajo elegido.' : 'Te lleva a los pagos de este presupuesto.', en: boton(`Ver ${e.etiquetaMin}`) },
      { titulo: 'Si fue un error', texto: 'Mientras no hayas cobrado nada, lo volvés atrás y el trabajo se borra.', en: boton('Deshacer aceptado') },
      { titulo: 'Hacer uno parecido', texto: 'Crea una copia para cambiarle lo que quieras.', en: boton('Duplicar') },
      { titulo: 'Si cambiaste algo', texto: 'Guardá los cambios antes de mandarlo.', en: boton('Guardar cambios') },
    ],
  },
  {
    id: 'materiales-catalogo',
    ruta: '/materiales',
    cuando: () => pestanaElegida('Catálogo'),
    pasos: () => [
      { titulo: 'El catálogo', texto: 'Son los materiales que usás, con su precio. Se cargan una vez y después los elegís de la lista.' },
      { titulo: 'Agregar un material', texto: 'Tocá acá. Ponele nombre, en qué se mide y cuánto sale.', en: boton('Nuevo material') },
      { titulo: 'Buscar', texto: 'Escribí una parte del nombre.', en: css('input[type="search"]') },
      { titulo: 'Cambiar un precio', texto: 'Tocá el lápiz del material que quieras cambiar.', en: dentroDe(tarjeta('Catálogo'), boton('Editar')) },
      { titulo: 'Una foto', texto: 'Tocá el cuadradito para sacarle o elegirle una foto. Sale en el PDF del listado.', en: dentroDe(tarjeta('Catálogo'), primero(boton('Agregar foto'), boton('Cambiar foto'))) },
      { titulo: 'Los que ya no usás', texto: 'No se borran: los seguís teniendo acá por si los necesitás.', en: primero(campo('Mostrar inactivos'), boton('Filtrar')) },
    ],
  },
  {
    id: 'proveedores',
    ruta: '/proveedores',
    pasos: () => [
      { titulo: 'Tus proveedores', texto: 'Son los negocios donde comprás. Acá tenés sus datos a mano.' },
      { titulo: 'Clientes y proveedores', texto: 'Están juntos en Contactos. Con estas pestañas pasás de unos a otros.', en: css('[role="tablist"][aria-label="Contactos"]') },
      { titulo: 'Agregar uno', texto: 'Tocá acá. Con el nombre alcanza; el resto lo completás cuando quieras.', en: boton('Nuevo proveedor') },
      { titulo: 'Buscar', texto: 'Escribí el nombre o con quién hablás.', en: css('input[type="search"]') },
      { titulo: 'La lista', texto: 'Tocá uno para ver o cambiar sus datos.', en: tabla },
    ],
  },
  {
    id: 'proveedor-nuevo',
    ruta: '/proveedores/nuevo',
    pasos: () => [
      { titulo: 'Cargar un proveedor', texto: 'Los datos del negocio donde comprás.' },
      { titulo: 'Completar solo', texto: 'Si tenés el CUIT, escribilo y tocá acá: buscamos el nombre por vos.', en: boton('Buscar en padrón') },
      { titulo: 'El nombre', texto: 'Con esto ya alcanza. El resto es por si lo querés tener a mano.', en: campo('Nombre o razón social') },
      { titulo: 'Guardar', texto: 'Cuando esté, tocá acá.', en: css('button[type="submit"]') },
    ],
  },
  {
    id: 'proveedor-editar',
    ruta: '/proveedores/:id/editar',
    pasos: () => [
      { titulo: 'Cambiar los datos', texto: 'Corregí lo que haga falta.' },
      { titulo: 'Si ya no le comprás', texto: 'Destildá esto: deja de aparecer para elegir, pero no se pierde nada.', en: campo('Activo') },
      { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: css('button[type="submit"]') },
    ],
  },
  {
    id: 'materiales-listados',
    ruta: '/materiales',
    pasos: () => [
      { titulo: 'Los materiales', texto: 'Acá armás la lista de lo que hay que comprar para un trabajo.' },
      { titulo: 'Las dos partes', texto: 'Listados: lo que hay que comprar. Catálogo: tus materiales con precio.', en: nombrado('Materiales') },
      { titulo: 'Hacer una lista', texto: 'Tocá acá para armar una nueva.', en: boton('Nuevo listado') },
      { titulo: 'Tus listas', texto: 'Tocá una para abrirla, cambiarla o sacar el PDF.', en: primero(tabla, contenedorDe(css('section li'))) },
    ],
  },
  guiaListado('/materiales/listados/nuevo'),
  guiaListado('/materiales/listados/:id'),
];
