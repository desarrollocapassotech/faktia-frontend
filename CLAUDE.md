# Faktia — frontend

Faktia: sistema de facturación electrónica multi-tenant (ARCA). Vite 6 + React 19 + React Router 7 + TanStack Query 5 + Tailwind 4 + lucide-react.
Arquitectura general en `../ARCHITECTURE.md`; estado y pendientes en `../PLAN.md`. Backend en `../faktia-backend`.

## Forma de trabajo

- **No crear ramas, commits ni push.** Se trabaja sobre la rama actual y el usuario commitea. Al terminar, decir qué archivos van juntos para que pueda commitear por partes.
- No cambiar lógica de negocio, endpoints ni integraciones cuando el pedido es de UI.
- Antes de dar algo por terminado: `npm run typecheck`, `npm run lint` y `npm run build` (el CI corre lint + build).
- Finales de línea LF (`.gitattributes`). Si se reescribe un archivo desde un script en Windows, guardarlo en UTF-8 sin BOM y con LF.
- Textos de la UI en español rioplatense con voseo ("Elegí", "Cargá"), frases cortas, sin emojis. Nombres de variables, componentes y comentarios también en español, como el resto del código.

## Identidad visual (Faktia)

Estilo nórdico: minimalista, mucho aire, pocos colores bien usados, nada recargado. Sin gradientes, sin sombras pesadas.

- **Nombre:** "Faktia"; en el logo siempre "faktia" en minúscula.
- **Logos:** en `public/brand/` (horizontal, ícono, app-icon, favicon, cada uno en versión normal, negativo y mono). **No redibujar ni recolorear**: usar los archivos.
  - Negativo sobre fiordo (sidebar, header mobile); horizontal en el login; ícono mono gris en estados vacíos; ícono en los loaders.
- **Tokens:** única fuente en `src/styles/tokens.css` (variables `--fk-*` en `:root` y utilidades de Tailwind con el mismo nombre: `bg-fk-fiordo`, `text-fk-gris-texto`, `rounded-fk`, `shadow-fk-modal`…). **Nunca hex sueltos** en componentes. La paleta por defecto de Tailwind está desactivada (`red-500` y similares no existen).
  - Fiordo `#1E3A4C` principal · Terracota `#C45C3B` solo acento sin texto (pliegue, barra activa) · Terracota texto `#A84A2C` para texto chico y fondo del CTA · Blanco roto `#F2F1EC` fondo · Blanco cards/tablas/inputs · Grafito `#1B262D` texto · Gris texto `#4A5258` secundario · Niebla `#DDE3E6` superficies y hover · Borde `#E4E2DA` · Pino `#23423A` OK.
  - Estados (fondo/texto): OK `#E3ECE8/#23423A`, pendiente `#F6EDD8/#8A6414`, error `#F7E2DE/#A3352B`, info/borrador `#DDE3E6/#1E3A4C`.
  - Si hace falta un color nuevo, **no inventarlo**: preguntar.
- **Contraste:** mínimo WCAG AA (4,5:1 en texto normal). El terracota `#C45C3B` no da AA con texto blanco chico: para botones y texto usar `terracota-texto`. Si un par no llega, avisar.
- **Tipografía:** Familjen Grotesk (Google Fonts, 400/500/600/700) para todo. Monoespaciada solo para hashes, API keys, PEM y código.
  - Título de página `fk-titulo` (32/600, -0.02em, fiordo) · subtítulo/título de card `fk-subtitulo` (20/600) · cuerpo 15–16/400, interlineado 1.5 · etiquetas y headers de tabla `fk-etiqueta` (12/700, mayúsculas, 0.12em, gris texto).
  - Importes, números de comprobante, CUIT y fechas con `tabular-nums`; importes alineados a la derecha (`fk-num`).
- **Espaciado y forma:** escala de 4 px. Radios: 4 px (`rounded-fk`) inputs, botones y cards; 8 px (`rounded-fk-modal`) modales; 999 px (`rounded-fk-badge`) solo badges. Cards con borde 1 px, sin sombra; modales con `shadow-fk-modal`.
- **Foco visible** en todo lo interactivo (global en `index.css`): outline 2 px fiordo, offset 2 px. Sobre fondos fiordo, envolver en `.fk-sobre-oscuro` (el foco pasa a blanco roto).
- **Favicon, apple-touch-icon y manifest** ya configurados (`index.html`, `public/manifest.webmanifest`, theme `#1E3A4C`, fondo `#F2F1EC`, title "Faktia").

## Componentes (usar estos antes de armar estilos a mano)

`src/components/ui.tsx` y `src/components/estilos.ts`:

- `Boton` con variantes:
  - `primario` (terracota-texto, texto blanco): **uno solo por pantalla**, el CTA principal (el terracota no pasa del ~5% de la pantalla).
  - `secundario` (fondo fiordo).
  - `terciario` (borde fiordo): Cancelar, Anterior/Siguiente, acciones secundarias.
  - `destructivo` (texto `#A3352B`): eliminar, revocar, descartar.
  - `fantasma` (solo texto): acciones dentro de filas (Editar, Quitar).
  - Altura mínima 40 px. Para algo que no es `<button>`, usar `claseBoton(variante)`.
- `Campo` (label 13/600 arriba, `ayuda` o `error` debajo), `Entrada`, `EntradaNumero` (formato argentino, alineado a la derecha), `Selector`, `claseInput`, `claseArchivo` para `<input type="file">`.
- `Tarjeta`: card blanca con borde y título opcional.
- `EncabezadoPagina`: título, `migas`, descripción, `acciones` y `junto` (número o badge al lado del título).
- `Migas`: breadcrumbs. **En pantallas de detalle o alta se usan breadcrumbs, no un link "← volver".** Ejemplo: `Comprobantes › Nueva factura`.
- Tablas: `<ContenedorTabla><table className="fk-tabla">`. Header en etiqueta, filas de 48 px, hover niebla, `className="fk-num"` en celdas y `th` de importes. En mobile la tabla scrollea dentro de su contenedor.
- `Etiqueta` (badge con `tono`: ok, pendiente, error, info) y `EtiquetaEstado`.
  - Los estados se definen en `src/lib/formato.ts` como `{ texto, tono, tachado? }`, nunca con clases sueltas.
  - Mapeo:
    - ok: emitido, cobrado, facturado, listo, confirmado.
    - pendiente: verificando, en revisión, ambiente de pruebas.
    - error: rechazado, con errores, fallido.
    - info: borrador, inactivo, anulado (este último tachado).
- `Aviso` (ambar, azul, verde) y `AlertaError` (error de API con detalle técnico desplegable).
- `Modal` y `Vacio`: ícono mono gris, frase corta y `accion` con el CTA cuando tiene sentido.
- **Carga progresiva con esqueletos** (`components/Esqueletos.tsx`): mientras llegan los datos, cada parte de la pantalla muestra la forma de lo que va a aparecer. Lo que ya está listo se muestra enseguida; lo que falta, en esqueleto. Nada de partes vacías ni de un loader que tape la pantalla entera.
  - Piezas: `EsqueletoTabla` (dentro de la Tarjeta, en lugar de `ContenedorTabla`; en celular se ve como tarjetas), `EsqueletoLista`, `EsqueletoIndicadores`, `EsqueletoDatos`, `EsqueletoCampos`, `EsqueletoFichas`, `EsqueletoTarjeta`, `EsqueletoTexto`.
  - Pantalla entera (`return` antes de tener el registro): `EsqueletoPagina` con las `migas` de arriba (la última queda en esqueleto) y `children` con la forma de la pantalla. Secciones dentro de una pantalla que ya tiene encabezado (pestañas de Configuración, editor): `EsqueletoSeccion`.
  - Copiar la forma real (cantidad de columnas, columnas de importes en `numericas`, cards lado a lado) para que al llegar los datos no se mueva nada.
  - `Cargando` (la impresora de tickets) queda solo para arrancar la sesión o la app (`RequireAuth`, `LayoutAdmin`, `AccesoPage`, `VerificarReciboPage`), donde todavía no hay pantalla que dibujar.
- **Acciones por fila:** pocas (idealmente una o dos: abrir y PDF). Las demás van dentro de la pantalla del registro. **No mostrar íconos deshabilitados**: solo los que se pueden usar en esa fila.
- `MenuAcciones` (botón "⋯"): en el encabezado de una pantalla de detalle, para lo que no es del día a día (editar datos, eliminar, listados). A la vista queda solo la acción principal (ej.: obra → Registrar entrega).
- **Toasts (éxito y error):** toda acción que guarda, crea, borra o cambia algo avisa con un toast. Tienen forma de ticket (`components/Toasts.tsx`, estilos `.fk-ticket*` en `index.css`): no cambiarlo por un toast genérico.
  - **Cada `useMutation` lleva `meta`** con mensajes propios, cortos y en voseo: `meta: { exito: 'Cliente creado.', error: 'No se pudo guardar el cliente.' }`. El `MutationCache` de `main.tsx` los muestra solo.
  - `exito`: sin él no hay toast de éxito (sirve para consultas que ya muestran su resultado en pantalla, y para lo que corre solo al abrir una pantalla: el usuario no hizo nada). Puede depender del render: `cliente ? 'Cliente actualizado.' : 'Cliente creado.'`.
  - `error`: es el título; debajo va el mensaje de la API. Sin él, el título es el mensaje de la API. `error: false` lo silencia (solo si el error ya se maneja de otra forma). Los 401 no muestran toast.
  - Si el mensaje depende de las variables o de la respuesta (estado nuevo, activar/desactivar, resultado de ARCA), llamar `toast.exito()` / `toast.error()` de `@/lib/toasts` en el `onSuccess` y no poner `exito` en `meta`.
  - El `AlertaError` del formulario se mantiene: el toast avisa aunque el error quede fuera de la vista y el `AlertaError` deja el detalle junto al formulario.
- **Confirmación antes de las acciones importantes:** duplicar, enviar o compartir (email, WhatsApp), cambiar de estado, activar/desactivar/pausar, eliminar/quitar/descartar, revocar, reenviar, generar o confirmar en lote, reemplazar datos (actualizar precios, cargar ejemplos).
  - Usar `await confirmar({ titulo, mensaje, accion, peligro })` de `@/lib/confirmar` (el diálogo es `components/Confirmacion.tsx`, montado en `main.tsx`). **Nunca `window.confirm`.**
  - `titulo` como pregunta ("¿Duplicar el presupuesto?"), `mensaje` con qué pasa en concreto (y si no se puede deshacer), `accion` con el verbo del botón ("Duplicar", "Enviar"). `peligro: true` si borra, rechaza, pausa o no tiene vuelta atrás.
  - No hace falta para guardar un formulario, navegar, ver o descargar, ni cuando la acción ya abre su propio modal de confirmación (emitir, anular recibo, crear proyecto, pasar a producción).
  - Si se repiten en un módulo, juntar los textos en un archivo (ej.: `pages/presupuestos/confirmaciones.ts`).
- **Guías de uso** (`src/guias/` + `components/Guias.tsx`): cada pantalla y cada modal con algo para completar tiene un tutorial paso a paso. Se abre solo la primera vez que se entra a la pantalla (por usuario y dispositivo, `localStorage` `faktia.guias.<usuarioId>`) y siempre con "¿Cómo se usa?" de la barra de arriba, o el "?" del encabezado del modal.
  - **Pantalla, pestaña o modal nuevo: agregarle su guía** en `trabajo.ts`, `cobranzas.ts`, `configuracion.ts`, `inicio.ts` o `modales.ts` (estos se reconocen por su título). El orden importa: gana la primera que coincide.
  - Cada paso marca una parte de la pantalla **por su texto visible** (`tarjeta('Plan de pagos')`, `campo('Importe')`, `boton('Guardar')`). **Si se cambia el nombre de una tarjeta, un campo o un botón, cambiarlo también en su guía**: un paso que no encuentra su parte se saltea sin avisar.
  - **Cada tarjeta con algún paso adentro muestra un "?" tenue** (`components/AyudaTarjeta.tsx`) que abre solo esos pasos. Sale solo en `Tarjeta` e `Indicador`: no hay que marcar nada. Para que una tarjeta lo tenga, alcanza con que algún paso de la guía marque la tarjeta o algo de adentro.
  - Textos: una o dos frases, como se lo explicarías a alguien al lado. Sin jerga; si un término de la pantalla es difícil, decir qué es. No asumir el género de "obra/proyecto" (usar "trabajo" o "cada …").
- `MarcoPublico`: pantallas sin sesión (fondo fiordo, card blanca con el logo y el tagline "Facturar no debería ser un trámite.").

## Layout y criterios de pantalla

- `AppLayout`:
  - **Desktop:** sidebar fiordo a toda la altura, con el logo negativo arriba (ícono cuando está colapsado). Ítems en blanco roto; el activo lleva barra terracota de 3 px, fondo y texto en 600 (la barra sola no llega a 3:1).
  - **Mobile:** header fiordo con el logo y menú desplegable.
- **Usuario:** pensar siempre en alguien que no usa sistemas y se agobia con mucho texto o muchos botones. Lo de todos los días tiene que estar a pocos clics, con poco texto y bien visual.
  - **Asistente** (`pages/InicioPage.tsx`, ruta `/`, primer ítem del menú con el ícono de IA): un chat como los conocidos (`pages/inicio/Asistente.tsx`, Gemini por el backend) que busca datos, explica cómo se usa cada parte y prepara pantallas, nunca guarda. Se le puede hablar manteniendo apretado el micrófono (`pages/inicio/dictado.ts`, reconocimiento de voz del navegador). Lo diario (según los módulos: caja, nuevo presupuesto, registrar pago, nueva factura, materiales) va en botones debajo de la caja; en celular, a toda la altura y con la caja abajo. Sin `GEMINI_API_KEY` en el servidor, la pantalla se llama Inicio (casita) y muestra lo diario en botones grandes. "Registrar pago" pregunta si pagó un cliente (abre `/proyectos/:id?entrega=1`, que con Cuenta corriente lleva a la cuenta del cliente con la obra elegida) o si se le pagó a un proveedor (`/cuenta-corriente/proveedores/:id?pago=1`).
  - **Menú:** Asistente (o Inicio), Caja, Presupuestos, Obras, Materiales, Cuenta corriente y Comprobantes, en ese orden; al fondo Contactos y Configuración. Contactos junta Clientes y Proveedores en pestañas (`PestanasContactos`, rutas `/clientes` y `/proveedores`); sin proveedores (ni materiales ni caja) se llama Clientes y no tiene pestañas. Con Cuenta corriente, Comprobantes y Obras no van en el menú: Comprobantes es una pestaña de la cuenta y cada obra es un filtro de la cuenta de su cliente (`/cuenta-corriente/:clienteId?obra=:id`, `PanelObra` con `enCuenta`); `/proyectos/:id` lleva ahí. La obra nace sola al aceptar el presupuesto. **Obra simple** (`PanelObra`): Acordado, Cobrado y Falta cobrar; a la vista solo "Cobrar"; plan de pagos, adicionales, datos y listado de materiales en el "⋯". El plan se ve solo con más de un pago y los adicionales solo si hay. Sin certificaciones de avance ni botón de finalizar (el estado se cambia en "Editar datos", solo para archivar). Abierto en pantallas anchas (≥ 1280 px) y se recuerda si el usuario lo cierra (`localStorage` `fk-menu`).
  - **Si hay una sola opción, no se pregunta:** no mostrar un paso, selector o campo con una única opción (ej.: forma de factura, punto de venta). Lo que se puede deducir se completa solo y se deja cambiar (ej.: "Factura A · Cambiar", período y vencimiento de servicios ya cargados).
  - **Textos de ayuda:** solo los que evitan un error. Nada de "Opcional.", "Por defecto…" ni explicaciones técnicas (CAE, ARCA) donde no hacen falta. Buscadores con placeholder "Buscar" y el detalle en `aria-label`.
  - **Números de resumen:** pocos y en palabras de todos los días (ej.: obra = Acordado, Cobrado, Falta cobrar con lo vencido en rojo debajo). Nada de jerga contable ("exigible").
- **Barra superior:** el usuario y, **solo en Comprobantes, Configuración y Primeros pasos**, el aviso de "Ambiente de pruebas" y lo que falta para facturar (certificado, producción). En el resto de las pantallas es ruido. **No repetir el nombre de la empresa** (es redundante con el usuario).
- **Aprovechar el ancho:** el contenido usa casi todo el ancho (`--fk-ancho-contenido`) con márgenes laterales, sin grandes vacíos arriba ni a los costados.
  - Formularios largos: en pantallas anchas, cards lado a lado (`xl:grid-cols-2`) o más columnas en la grilla de campos (ej.: Recibos, Datos del emisor).
- **Pestañas: cada pestaña lleva un ícono** de `lucide-react` a la izquierda del texto (`h-4 w-4`, `strokeWidth={1.75}`, `aria-hidden`).
  - Vale también para los selectores que funcionan como pestañas: filtros por estado, elección de tipo.
  - Referencias: `ConfiguracionPage.tsx`, filtros de `ImportacionDetallePage.tsx`, tipo de recibo en `RecibosPage.tsx`.
  - La fila de pestañas puede deslizarse en horizontal en mobile, **sin barra de scroll visible**.
- **Listas simples:** nada de controles que no sirven todavía (helpers en `lib/filtros.ts`).
  - Con menos de 3 registros (`MIN_PARA_FILTRAR`) no hay buscador ni filtros. Se cuenta sobre la lista completa, sin filtrar, y sin filtros se ignoran sus valores por defecto: no puede quedar nada escondido.
  - Un filtro por estado muestra solo las opciones con registros (`opcionesConRegistros`); si todos están en el mismo estado, no se dibuja.
  - "Mostrar inactivos" (`FiltroInactivos`) aparece solo si hay inactivos, y siempre se llama así.
  - Lista vacía: el botón de crear va en el medio (`Vacio accion`) y el de arriba se oculta. Nunca los dos.
  - En una `Tarjeta` con título, el buscador y los filtros van en `filtros` (al lado del título).
- **Elegir algo guardado** (cliente, proveedor, obra, material): con `SelectorCliente`, `SelectorProveedor`, `SelectorProyecto` o `SelectorBuscable` con `onCrear`. Siempre con buscador y, al pie de la lista, el botón para crearlo en un modal sin salir de la pantalla. Sin elegir dice "Elegí un cliente", "Sin proveedor", "Sin obra"…
- **Elegir o escribir** (unidad de un ítem o de un material): `EntradaConLista`. Sin opción "Otra": lo que no está en la lista se escribe en el mismo campo.
- **Moneda:** en selectores, "Pesos" y "Dólares", nunca el símbolo.
- **Responsive y mobile (obligatorio en todo lo nuevo):** toda pantalla y componente tiene que funcionar bien en un celular de 390 px, no solo "entrar". Nada genera scroll horizontal de la página.
  - **Filtros:** en celular, todo lo que no es la búsqueda va plegado en `FiltrosPlegables` (botón "Filtrar (n)"), para que la lista se vea apenas se entra. Desde `sm` se ven en la fila.
  - **Tablas:** siempre dentro de `ContenedorTabla`. En celular cada fila se ve como una tarjeta (primera columna como título, el resto con el nombre de su columna, acciones al pie): los nombres salen solos del `<thead>`, así que cada columna tiene que tener título (la de acciones puede ir vacía o decir "Acciones"). `movil="scroll"` solo para grillas que no se leen como tarjeta.
  - **Formularios largos:** la fila de Guardar/Cancelar va en `BarraAcciones` (en celular queda fija abajo).
  - **Encabezado:** las `acciones` de `EncabezadoPagina` se reparten el ancho en celular; no poner más de 3 botones (el resto, en la pantalla o en un menú).
  - **Toque:** blancos de al menos 40 px en celular (`BotonIcono` ya lo hace); nada que dependa del hover.
  - **Grillas y flex:** las celdas de un `grid`/`flex` que tienen texto largo, barras de herramientas o inputs llevan `min-w-0` (si no, no se achican y desbordan). Los `<fieldset>` ya tienen `min-width: 0` global.
  - **Inputs:** el tamaño de letra de los inputs en celular es 16 px (global), para que iOS no haga zoom.
  - **Revisar en 390 px** antes de dar por terminada una pantalla nueva o un cambio de layout (ver "Revisión visual").
- **Campos obligatorios y errores:** lo obligatorio lleva `required` en el control (también `SelectorCliente`, `SelectorBuscable` y `EditorTexto`): el `*` rojo sale solo en el `Campo`. Si la regla no es del control (ej.: al menos un material), `obligatorio` en el `Campo`.
  - El error va en rojo debajo de su campo. Los del navegador salen solos; los del formulario o del servidor los reparte `AlertaError` según las palabras del mensaje (`REGLAS` en `lib/erroresDeCampo.ts`). **Si se agrega un mensaje o un campo nuevo, revisar que una regla los una.** En listas de renglones, `data-fila={i + 1}` en cada uno y mensajes "Ítem 2: falta…".
  - No deshabilitar el botón de guardar porque falte un dato: que se pueda tocar y marque qué falta. Importes que no pueden ser 0: `mayorACero`.
- **Cambios sin guardar:** todo formulario (pantalla o modal) declara sus valores con `useCambiosSinGuardar(valores, mutacionQueGuarda)` (`lib/cambios.ts`): avisa al cerrar la pestaña, al ir a otra pantalla, al cerrar sesión y al cerrar un modal (✕, Cancelar o tocar afuera). El "Cancelar" de un modal es `BotonCancelar`. Si se navega sin perder nada (ej.: después de eliminar), `navigate(ruta, { state: SIN_AVISO })`.
- **Modales:** en escritorio un clic afuera **nunca** cierra el modal (se pierde lo cargado): se cierra con la ✕, Cancelar o su acción. En celular son hojas que suben desde abajo y tocar afuera sí las cierra. Ya lo resuelve `Modal`: no armar modales a mano. Los botones del pie van siempre en `AccionesModal` (último hijo del contenido), que los deja fijos abajo mientras el resto se desplaza.
- **Tooltips:** con `data-tooltip="Texto"` en cualquier elemento (`data-tooltip-lado="derecha"` si va al costado); los dibuja `components/Tooltip.tsx`, montado en `main.tsx`. **Nunca `title`**: muestra el del navegador. Un texto cortado con "…" (`truncate`, `line-clamp`) se muestra entero solo, sin marcar nada. Un botón de solo ícono lleva además `aria-label`. En celular no aparecen: nada importante puede estar solo ahí.
- **Íconos:** siempre `lucide-react`, trazo 1.75, nunca emojis.
- **Animaciones fluidas:** animar solo `transform` y `opacity` (nunca `clip-path`, `height`, `width` ni `steps()`), con curvas suaves. Si el elemento tiene sombra o máscara, la sombra va en el elemento que se mueve y la máscara en un hijo (ver `.fk-papel-*` en `index.css`). Siempre respetar `prefers-reduced-motion`.
- **Reordenar con flechas (subir/bajar):** el movimiento se anima para que se vea qué renglón sube y cuál baja. Usar `useAnimarMovimiento()` de `src/lib/animarMovimiento.ts`:
  - `ref={animar.ref(clave)}` en el elemento de cada renglón, con la misma clave estable del `key` (nunca el índice).
  - `animar.capturar()` justo antes del `setState` que cambia el orden.
  - El renglón necesita fondo propio (`bg-fk-blanco`) para no transparentar al cruzarse con el vecino.
  - Ya respeta "reducir movimiento" del sistema. Referencia: ítems de `PresupuestoPage.tsx`.

## Revisión visual

Para mirar pantallas sin backend: un API simulado con Node más Vite con `VITE_API_URL` apuntando a él. Chrome headless no baja de ~500 px de ancho: para mobile, capturar dentro de un iframe de 390 px. Borrar cualquier archivo temporal agregado a `public/`.
