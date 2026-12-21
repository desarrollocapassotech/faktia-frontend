import type { Modulo } from '@/lib/modulos';
import type { Ambiente, CondicionIva } from '@/lib/tipos';

export interface Administrador {
  id: string;
  email: string;
  nombre: string | null;
}

export interface EmpresaAdmin {
  id: string;
  slug: string;
  nombreFantasia: string;
  razonSocial: string | null;
  cuit: string | null;
  condicionIva: CondicionIva | null;
  ambienteArca: Ambiente;
  activo: boolean;
  modulos: Modulo[];
  etiquetaProyecto: string;
  etiquetaProyectoPlural: string;
  datosFiscalesCompletos: boolean;
  createdAt: string;
}

export interface EmpresaListado extends EmpresaAdmin {
  usuarios: number;
  ultimoAcceso: string | null;
}

export interface UsuarioAdmin {
  id: string;
  email: string;
  nombre: string | null;
  activo: boolean;
  /** EMPLEADO: solo la caja del día (mostrador). */
  perfil: 'ADMINISTRADOR' | 'EMPLEADO';
  tienePassword: boolean;
  creadoPor: string;
  ultimoAcceso: string | null;
  createdAt: string;
}

export interface AccionAdmin {
  id: string;
  accion: string;
  detalle: Record<string, unknown> | null;
  createdAt: string;
  administrador: string;
}

export interface EmpresaDetalle extends EmpresaAdmin {
  usuarios: UsuarioAdmin[];
  acciones: AccionAdmin[];
}

/** Respuesta de las operaciones que generan una contraseña temporal (se muestra una sola vez). */
export interface ConPassword {
  password: string;
  usuario?: UsuarioAdmin;
}
