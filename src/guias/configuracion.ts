import { boton, campo, nombrado, pestanaElegida, tarjeta } from './localizar';
import type { GuiaPantalla, PasoGuia } from './tipos';

/** Cada pestaña de Configuración tiene su guía. */
const seccion = (id: string, pestana: string, pasos: PasoGuia[]): GuiaPantalla => ({
  id: `configuracion-${id}`,
  ruta: '/configuracion',
  cuando: () => pestanaElegida(pestana),
  pasos: () => pasos,
});

export const GUIAS_CONFIGURACION: GuiaPantalla[] = [
  seccion('plantilla', 'Diseño del PDF', [
    { titulo: 'Cómo se ven tus papeles', texto: 'Acá elegís el logo y los colores de lo que le mandás a tus clientes.' },
    { titulo: 'Tu logo', texto: 'Subí la imagen de tu logo. Sale en todos los PDF.', en: tarjeta('Logo') },
    { titulo: 'El color', texto: 'Elegí el color de tu marca.', en: campo('Color principal') },
    { titulo: 'El texto de abajo', texto: 'Sale al final de la hoja. Por ejemplo, tus datos del banco.', en: campo('Texto al pie') },
    { titulo: 'Tu firma', texto: 'Escribí cómo firmás, por ejemplo tu nombre completo.', en: campo('Firma') },
    { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: boton('Guardar') },
  ]),
  seccion('logo', 'Logo', [
    { titulo: 'Tu logo', texto: 'Subí la imagen de tu logo. Sale arriba en el PDF del resumen de caja.', en: tarjeta('Logo') },
  ]),
  seccion('preferencias', 'Preferencias', [
    { titulo: 'A tu gusto', texto: 'Acá acomodás Faktia a tu forma de trabajar.' },
    { titulo: 'Cómo les decís', texto: 'Si a tus trabajos les decís "obras", escribilo acá y cambia en todos lados.', en: campo('Cómo le decís a cada trabajo') },
    { titulo: 'Cuánto valen tus presupuestos', texto: 'Cuántos días le das al cliente para contestarte.', en: campo('Validez de los presupuestos') },
    { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: boton('Guardar') },
  ]),
  seccion('notificaciones', 'Notificaciones', [
    { titulo: 'Que te avisemos', texto: 'Te mandamos un correo electrónico cuando un cobro está por vencer o ya venció.', en: tarjeta('Vencimientos') },
    { titulo: 'Con cuánto tiempo', texto: 'Cuántos días antes querés que te empecemos a avisar.', en: campo('Días de anticipación') },
    { titulo: 'A quién le llegan', texto: 'Escribí cada correo electrónico que quiera recibirlos. Pueden ser de gente que no usa Faktia.', en: nombrado('Quién los recibe') },
    { titulo: 'Probarlo', texto: 'Tocá acá y te llega uno de ejemplo.', en: boton('Mandarme una prueba') },
    { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: boton('Guardar') },
    { titulo: 'Lo que hay para avisar', texto: 'Lo que está por vencer y lo que ya venció.', en: tarjeta('Para avisar') },
  ]),
  seccion('caja', 'Caja', [
    { titulo: 'Los turnos', texto: 'Lo que se carga en la caja se separa solo en mañana y tarde, según la hora.' },
    { titulo: 'El cambio de turno', texto: 'Desde esta hora, lo que se carga es del turno tarde.', en: campo('Desde qué hora es turno tarde') },
    { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: boton('Guardar') },
  ]),
  seccion('certificados', 'Certificados ARCA', [
    { titulo: 'El permiso de ARCA', texto: 'Para facturar de verdad, ARCA te da un permiso que se llama certificado. Dura 2 años.' },
    { titulo: 'Paso a paso', texto: 'Seguí las indicaciones: en cada paso te decimos dónde entrar y qué tocar.', en: tarjeta('Certificado de ARCA') },
    { titulo: 'Dónde estás', texto: 'Acá ves los pasos que ya hiciste. Podés dejarlo y seguir otro día.', en: nombrado('Pasos') },
    { titulo: 'Si no te animás', texto: 'Pedile ayuda a tu contador.' },
  ]),
  seccion('puntos', 'Puntos de venta', [
    { titulo: 'Los puntos de venta', texto: 'Es el número con el que empiezan tus facturas. Casi siempre alcanza con uno.' },
    { titulo: 'Los que tenés', texto: 'Acá ves cuáles están en uso.', en: tarjeta('Puntos de venta') },
    { titulo: 'Agregar uno', texto: 'Primero crealo en la página de ARCA. Después poné acá el mismo número.', en: tarjeta('Agregar punto de venta') },
  ]),
  seccion('produccion', 'Activar facturación', [
    { titulo: 'Facturar de verdad', texto: 'Hasta que no actives esto, tus facturas son de prueba.' },
    { titulo: 'Qué te falta', texto: 'Lo que tiene un tilde está listo. Lo que tiene una cruz hay que resolverlo.', en: tarjeta('Chequeo previo') },
    { titulo: 'Probar', texto: 'Tocá acá para ver si la conexión anda. No emite nada.', en: boton('Probar conexión') },
    { titulo: 'Tu cuenta de AfipSDK', texto: 'Faktia habla con ARCA a través de AfipSDK. Creá tu cuenta gratis en app.afipsdk.com, copiá el access token del panel y pegalo acá.', en: tarjeta('Cuenta de AfipSDK') },
    { titulo: 'Activar', texto: 'Escribí tu CUIT para confirmar. Desde ahí, tus facturas valen.', en: tarjeta('Pasar a producción') },
    { titulo: 'Volver a las pruebas', texto: 'Tocalo solo si querés dejar de facturar de verdad por un tiempo.', en: tarjeta('Volver a homologación') },
  ]),
  seccion('tarifas', 'Tarifas', [
    { titulo: 'El precio de cada cliente', texto: 'Si a cada cliente le cobrás distinto, guardalo acá. Se usa solo cuando subís una planilla.' },
    { titulo: 'Los que ya cargaste', texto: 'Cada cliente con su precio.', en: tarjeta('Tarifas por cliente') },
    { titulo: 'Agregar un precio', texto: 'Elegí el cliente, qué le cobrás y cuánto.', en: tarjeta('Nueva tarifa') },
    { titulo: 'Desde cuándo', texto: 'Poné desde qué día vale este precio.', en: campo('Vigente desde') },
  ]),
  seccion('mapeo', 'Plantillas Excel', [
    { titulo: 'Para leer tus planillas', texto: 'Una plantilla nos dice qué hay en cada columna de tu Excel. Se arma una vez.' },
    { titulo: 'Crear una', texto: 'Tocá acá y subí una planilla de ejemplo.', en: boton('Nueva plantilla') },
    { titulo: 'El ejemplo', texto: 'Subí un archivo como los que usás siempre. Solo miramos las columnas.', en: campo('Archivo de ejemplo') },
    { titulo: 'Qué es cada columna', texto: 'Decinos cuál es el cliente, cuál el precio, y así.', en: tarjeta('Columnas') },
    { titulo: 'Tus plantillas', texto: 'Con el lápiz las cambiás.', en: tarjeta('Plantillas de Excel') },
  ]),
  seccion('integraciones', 'Integraciones', [
    { titulo: 'Conectar otro sistema', texto: 'Esto es para quien te hace los sistemas. Si no usás otro programa, no toques nada.' },
    { titulo: 'Los conectados', texto: 'Son los programas que pueden entrar a tu Faktia. Con Revocar dejan de entrar.', en: tarjeta('Sistemas integrados') },
    { titulo: 'Conectar uno', texto: 'Ponele un nombre y marcá qué puede hacer. Te damos una clave que se ve una sola vez.', en: tarjeta('Nueva integración') },
  ]),
  seccion('webhooks', 'Webhooks', [
    { titulo: 'Avisarle a otro sistema', texto: 'Esto es para quien te hace los sistemas. Si no te lo pidieron, no toques nada.' },
    { titulo: 'Los que hay', texto: 'A dónde avisamos cuando pasa algo, por ejemplo una factura nueva.', en: tarjeta('Webhooks') },
    { titulo: 'Agregar uno', texto: 'Pegá la dirección que te pasaron y marcá qué querés avisar.', en: tarjeta('Nuevo webhook') },
  ]),
  // La primera pestaña, y la que queda si ninguna otra coincide.
  {
    id: 'configuracion-emisor',
    ruta: '/configuracion',
    pasos: () => [
      { titulo: 'La configuración', texto: 'Esto se completa una vez y casi no se vuelve a tocar.' },
      { titulo: 'Las partes', texto: 'Cada una es para una cosa distinta. Entrá a la que necesites.', en: nombrado('Secciones') },
      { titulo: 'Los datos de tu empresa', texto: 'Salen en lo que le mandás a tus clientes. Fijate que estén bien escritos.', en: tarjeta('Datos de tu empresa') },
      { titulo: 'El nombre que conoce la gente', texto: 'El de tu negocio, aunque en los papeles figure otro.', en: campo('Nombre de fantasía') },
      { titulo: 'Tu teléfono', texto: 'Para que el cliente te encuentre. Al lado va tu correo electrónico.', en: campo('Teléfono') },
      { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: boton('Guardar') },
    ],
  },
];
