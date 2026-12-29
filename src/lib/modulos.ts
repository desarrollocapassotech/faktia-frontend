import { useAuth } from '@/auth/auth-context';

/** Módulos que se habilitan por empresa (espejo de shared/modulos del backend). */
export type Modulo =
  | 'comprobantes'
  | 'recibos'
  | 'recibos-pago'
  | 'cuenta-corriente'
  | 'proyectos'
  | 'presupuestos'
  | 'materiales'
  | 'importaciones'
  | 'integraciones'
  | 'webhooks'
  | 'caja';

/** Los módulos que arman PDF o documentos: sin ninguno, los datos fiscales y el diseño del PDF no se usan. */
export const MODULOS_CON_DOCUMENTOS: readonly Modulo[] = ['comprobantes', 'recibos', 'recibos-pago', 'presupuestos', 'materiales'];

/**
 * Qué módulos tiene la empresa y cómo llama a sus proyectos ("Obra" / "Obras"). Mientras el perfil
 * no trae la lista (sesiones viejas), se asume todo habilitado: el backend igual rechaza lo que no.
 */
export function useEmpresa() {
  const { tenant, usuario } = useAuth();
  const modulos = tenant?.modulos;
  const tiene = (m: Modulo) => !modulos || modulos.includes(m);
  const etiqueta = tenant?.etiquetaProyecto || 'Proyecto';
  const etiquetaPlural = tenant?.etiquetaProyectoPlural || 'Proyectos';
  // El empleado (mostrador) solo usa la caja del día: el resto del menú y las pantallas no son para él.
  const esEmpleado = usuario?.perfil === 'EMPLEADO';
  return { tiene, esEmpleado, etiqueta, etiquetaPlural, etiquetaMin: etiqueta.toLowerCase(), etiquetaPluralMin: etiquetaPlural.toLowerCase() };
}

/**
 * Con Cuenta corriente, los comprobantes viven adentro de ella (una pestaña más) y no en el menú.
 * Sin ese módulo (una empresa que solo factura), Comprobantes sigue siendo su propia sección.
 */
export function useComprobantesEnCuenta(): boolean {
  const { tiene, esEmpleado } = useEmpresa();
  return !esEmpleado && tiene('cuenta-corriente') && (tiene('comprobantes') || tiene('recibos'));
}

/**
 * Con Cuenta corriente, cada obra (o proyecto) vive adentro de la cuenta de su cliente, como un filtro
 * más, y no tiene sección propia en el menú. Sin ese módulo sigue siendo su propia sección.
 */
export function useObrasEnCuenta(): boolean {
  const { tiene } = useEmpresa();
  return tiene('cuenta-corriente') && tiene('proyectos');
}

/** Dónde se abre una obra: en la cuenta de su cliente, con la obra elegida. */
export function rutaObraEnCuenta(o: { id: string; clienteId: string }, extra = ''): string {
  return `/cuenta-corriente/${encodeURIComponent(o.clienteId)}?obra=${encodeURIComponent(o.id)}${extra}`;
}

/** Nombre de cada módulo en pantalla, en el orden oficial del backend (shared/modulos). */
export const NOMBRES_MODULO: Record<Modulo, string> = {
  comprobantes: 'Facturación electrónica',
  recibos: 'Recibos de cobro',
  'recibos-pago': 'Recibos de pago',
  'cuenta-corriente': 'Cuenta corriente',
  proyectos: 'Proyectos',
  presupuestos: 'Presupuestos',
  materiales: 'Materiales y proveedores',
  importaciones: 'Importaciones',
  integraciones: 'Integraciones y API',
  webhooks: 'Webhooks',
  caja: 'Caja por turno',
};

/** Qué habilita cada módulo (para el panel de administración). */
export const DESCRIPCIONES_MODULO: Record<Modulo, string> = {
  comprobantes: 'Facturas A, B y C, notas de crédito y débito con CAE de ARCA.',
  recibos: 'Recibos de cobro en PDF con la plantilla de la empresa.',
  'recibos-pago': 'Recibos de pago a empleados, contratistas o proveedores.',
  'cuenta-corriente': 'Deudas, cobros, imputaciones, vencimientos y avisos por correo electrónico.',
  proyectos: 'Obras o proyectos con monto acordado, hitos, certificaciones y entregas.',
  presupuestos: 'Presupuestos con ítems frecuentes, observaciones y PDF.',
  materiales: 'Catálogo de materiales, proveedores y listados por obra.',
  importaciones: 'Facturación masiva desde Excel o CSV, con tarifas.',
  integraciones: 'API keys y API pública para sistemas externos.',
  webhooks: 'Avisos a sistemas externos cuando se emite un comprobante.',
  caja: 'Ingresos y egresos por turno, cheques, resumen y usuarios de mostrador.',
};

export const MODULOS: Modulo[] = Object.keys(NOMBRES_MODULO) as Modulo[];
