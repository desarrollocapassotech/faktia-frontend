import { boton, campo, css, enElMarco, nombrado, pestanaElegida, primero, tarjeta } from './localizar';
import type { GuiaPantalla } from './tipos';

const menu = enElMarco(primero(css('nav[aria-label="Principal"]'), boton('Abrir menú')));

export const GUIAS_INICIO: GuiaPantalla[] = [
  {
    id: 'inicio',
    ruta: '/',
    pasos: (e) => [
      { titulo: 'Te damos la bienvenida', texto: 'Esta es la pantalla principal. Acá tenés a mano lo que más se usa todos los días.' },
      { titulo: 'El menú', texto: 'Desde acá entrás a cada parte de Faktia. Si te perdés, tocá el primero y volvés a esta pantalla.', en: menu },
      { titulo: 'El asistente', texto: 'Escribile como le hablarías a una persona: "¿cuánto me debe Juan?". Busca los datos, te explica cómo se usa cada cosa y te lleva a donde tenés que ir.', en: nombrado('Escribí tu pregunta') },
      { titulo: 'Hablarle', texto: 'Si no querés escribir, mantené apretado el micrófono, decí la pregunta y soltalo: se manda sola.', en: boton('Mantené apretado para hablar') },
      ...(e.tiene('presupuestos') ? [{ titulo: 'Nuevo presupuesto', texto: 'Tocá acá para pasarle un precio a un cliente. Te queda un PDF listo para mandar.', en: boton('Nuevo presupuesto') }] : []),
      { titulo: `Finalizar ${e.etiquetaMin}`, texto: 'Cuando terminás un trabajo, tocá acá y elegilo. Si todavía te deben, la deuda sigue en la cuenta corriente.', en: boton('Finalizar') },
      { titulo: 'Registrar pago', texto: 'Tocá acá cuando un cliente te paga o cuando le pagás a un proveedor.', en: boton('Registrar pago') },
      { titulo: 'Nueva factura', texto: 'Tocá acá para hacer una factura.', en: boton('Nueva factura') },
      { titulo: 'Nuevo recibo', texto: 'Tocá acá para hacer el recibo de una plata que cobraste.', en: boton('Nuevo recibo') },
      { titulo: 'Materiales', texto: 'Acá están los precios de lo que usás y las listas de cada trabajo.', en: boton('Materiales') },
    ],
  },
  {
    id: 'primeros-pasos',
    ruta: '/primeros-pasos',
    pasos: () => [
      { titulo: 'Primeros pasos', texto: 'Acá dejás tu empresa lista para facturar. Se hace una sola vez.' },
      { titulo: 'Lo que falta', texto: 'Estas son las etapas. Se hacen en orden, una por una.', en: nombrado('Etapas') },
      { titulo: 'Los datos de tu empresa', texto: 'Completá estos datos. Son los que salen en tus facturas.', en: tarjeta('Datos de tu empresa') },
      { titulo: 'El certificado', texto: 'Es el permiso que da ARCA para facturar desde Faktia. Seguí los pasos: te decimos dónde tocar en cada uno.', en: tarjeta('Certificado de ARCA') },
      { titulo: 'Sin apuro', texto: 'Podés dejarlo por la mitad y seguir otro día.' },
    ],
  },
  {
    id: 'perfil',
    ruta: '/perfil',
    pasos: () => [
      { titulo: 'Tu perfil', texto: 'Acá están tus datos y tu contraseña.' },
      { titulo: 'Tus datos', texto: 'Escribí tu nombre y tocá Guardar.', en: tarjeta('Datos personales') },
      { titulo: 'Tu contraseña', texto: 'Para cambiarla, tocá el botón. Poné la que usás ahora y después la nueva, dos veces: al menos 10 letras o números.', en: tarjeta('Contraseña') },
    ],
  },
];

/** Panel de administración de Faktia. */
export const GUIAS_ADMIN: GuiaPantalla[] = [
  {
    id: 'admin-empresas',
    ruta: '/admin/empresas',
    pasos: () => [
      { titulo: 'Las empresas', texto: 'Acá están todas las empresas que usan Faktia.' },
      { titulo: 'Nueva empresa', texto: 'Tocá acá para dar de alta un cliente nuevo.', en: boton('Nueva empresa') },
      { titulo: 'Buscar', texto: 'Escribí el nombre y la lista se achica sola.', en: css('input[type="search"]') },
      { titulo: 'La lista', texto: 'Tocá una empresa para ver sus datos, sus usuarios y lo que tiene contratado.', en: css('table.fk-tabla') },
    ],
  },
  {
    id: 'admin-consultas',
    ruta: '/admin/consultas',
    pasos: () => [
      { titulo: 'Lo que preguntan', texto: 'Acá ves cada pregunta que le hicieron las empresas al asistente y qué se les contestó. Las empresas no ven esta lista.' },
      { titulo: 'Una sola empresa', texto: 'Elegí una para ver solo lo suyo.', en: nombrado('Empresa') },
    ],
  },
  {
    id: 'admin-uso',
    ruta: '/admin/uso',
    pasos: () => [
      { titulo: 'Uso del asistente', texto: 'Cuánto se usó el asistente este mes, quién lo usa y para qué.' },
      {
        titulo: 'El gasto en Claude',
        texto: 'Claude contesta mejor pero cuesta. Cuando lo gastado llega al tope del mes, contesta Gemini, que es gratis, hasta el mes que viene.',
        en: tarjeta('Gasto en Claude este mes'),
      },
      { titulo: 'Día por día', texto: 'Cuántas preguntas hubo cada día y quién las contestó.', en: tarjeta('Día por día') },
      { titulo: 'Por empresa', texto: 'Quién lo usa más y cuánto costó lo de cada una.', en: tarjeta('Por empresa') },
      { titulo: 'Qué preguntan', texto: 'Los temas más consultados: sirve para ver qué les cuesta.', en: tarjeta('Qué preguntan') },
    ],
  },
  {
    id: 'admin-empresa-nueva',
    ruta: '/admin/empresas/nueva',
    pasos: () => [
      { titulo: 'Dar de alta una empresa', texto: 'Son tres partes: la empresa, la persona que la va a usar y lo que contrató.' },
      { titulo: 'La empresa', texto: 'Poné el nombre. El identificador es el nombre corto y sin espacios.', en: tarjeta('Empresa') },
      { titulo: 'Cómo llama a sus proyectos', texto: 'Una constructora les dice "Obra". Esa palabra aparece en todo su Faktia.', en: campo('Cómo llama a sus proyectos') },
      { titulo: 'El primer usuario', texto: 'Con este correo electrónico va a entrar la persona.', en: tarjeta('Primer usuario') },
      { titulo: 'Lo que contrató', texto: 'Marcá solo lo que va a usar. Lo demás no le aparece, y así la pantalla queda más simple.', en: tarjeta('Módulos contratados') },
      { titulo: 'Crear la empresa', texto: 'Al terminar te mostramos una contraseña. Copiala: se ve una sola vez.', en: boton('Crear empresa') },
    ],
  },
  {
    id: 'admin-empresa-usuarios',
    ruta: '/admin/empresas/:id',
    cuando: () => pestanaElegida('Usuarios'),
    pasos: () => [
      { titulo: 'Los usuarios', texto: 'Estas son las personas que entran a esta empresa.', en: tarjeta('Usuarios') },
      { titulo: 'Agregar a alguien', texto: 'Tocá acá, poné su correo electrónico y te damos una contraseña para pasarle.', en: boton('Agregar usuario') },
      { titulo: 'Se olvidó la contraseña', texto: 'Con la llave le hacés una nueva.', en: boton('Generar contraseña nueva') },
      { titulo: 'Cerrar sus sesiones', texto: 'La persona sale de Faktia en todos sus dispositivos y tiene que volver a entrar.', en: boton('Cerrar sus sesiones') },
      { titulo: 'Sacarle el acceso', texto: 'No puede entrar más. No se borra nada y lo podés volver a activar.', en: boton('Desactivar') },
    ],
  },
  {
    id: 'admin-empresa-actividad',
    ruta: '/admin/empresas/:id',
    cuando: () => pestanaElegida('Actividad'),
    pasos: () => [{ titulo: 'La actividad', texto: 'Acá queda anotado cada cambio que se hizo desde este panel, quién lo hizo y cuándo.', en: tarjeta('Actividad') }],
  },
  {
    id: 'admin-empresa',
    ruta: '/admin/empresas/:id',
    pasos: () => [
      { titulo: 'Una empresa', texto: 'Acá ves y cambiás todo lo de esta empresa.' },
      { titulo: 'Las partes', texto: 'Tocá acá para pasar de los datos a los usuarios o a la actividad.', en: css('[role="tablist"]') },
      { titulo: 'Nombre y etiquetas', texto: 'El nombre de la empresa y cómo les dice a sus proyectos.', en: tarjeta('Nombre y etiquetas') },
      { titulo: 'Lo que contrató', texto: 'Marcá o desmarcá lo que usa. Si sacás algo, no se borra: solo deja de verse.', en: tarjeta('Módulos contratados') },
      { titulo: 'Guardar', texto: 'Los cambios valen recién cuando tocás acá.', en: boton('Guardar cambios') },
      { titulo: 'Suspender', texto: 'Nadie de la empresa puede entrar hasta que la reactives. Los datos quedan guardados.', en: boton('Suspender') },
      { titulo: 'Reactivar', texto: 'Tocá acá para que la empresa pueda volver a entrar.', en: boton('Reactivar') },
    ],
  },
];
