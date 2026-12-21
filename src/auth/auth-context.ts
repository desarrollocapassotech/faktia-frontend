import { createContext, useContext } from 'react';

export interface Usuario {
  id: string;
  email: string;
  nombre: string | null;
  /** false en los usuarios que creó una integración: entran por token de acceso y todavía no tienen contraseña. */
  tienePassword?: boolean;
  /** EMPLEADO (mostrador): solo ve la caja del día. Sin perfil (sesiones viejas), administrador. */
  perfil?: 'ADMINISTRADOR' | 'EMPLEADO';
}

export interface TenantSesion {
  id: string;
  slug: string;
  nombre: string;
  ambienteArca?: 'HOMOLOGACION' | 'PRODUCCION';
  /** false en una empresa recién registrada hasta que cargue sus datos fiscales en Configuración. */
  datosFiscalesCompletos?: boolean;
  /** Módulos habilitados de la empresa: el menú y las pantallas muestran solo estos. */
  modulos?: string[];
  /** Cómo se llama la entidad Proyecto en esta empresa (ej. "Obra" / "Obras"). */
  etiquetaProyecto?: string;
  etiquetaProyectoPlural?: string;
}

export interface DatosRegistro {
  nombreEmpresa: string;
  email: string;
  password: string;
}

export interface OpcionTenant {
  slug: string;
  nombre: string;
}

export type ResultadoLogin = { ok: true } | { ok: false; elegirTenant: OpcionTenant[] };

/**
 * Misma forma que expone Clerk (`useAuth().getToken()`), para poder reemplazar
 * el login propio sin tocar las pantallas.
 */
export interface AuthState {
  estado: 'cargando' | 'anonimo' | 'autenticado';
  usuario: Usuario | null;
  tenant: TenantSesion | null;
  getToken: () => string | null;
  login: (email: string, password: string, tenantSlug?: string) => Promise<ResultadoLogin>;
  /** Crea una empresa nueva con su primer usuario y deja la sesión abierta. */
  registrar: (datos: DatosRegistro) => Promise<void>;
  /** Vuelve a pedir /auth/me (ej. después de completar los datos fiscales). */
  refrescarPerfil: () => Promise<void>;
  /** Cambia el nombre visible del usuario. */
  actualizarNombre: (nombre: string) => Promise<void>;
  /** Cambia la contraseña. Cierra las demás sesiones y deja abierta la de este navegador. */
  cambiarPassword: (datos: { passwordActual?: string; passwordNueva: string }) => Promise<void>;
  /** Canjea un token de acceso de un solo uso (ver /acceso). Devuelve a dónde ir. */
  canjearAcceso: (token: string) => Promise<{ destino: string | null }>;
  logout: () => void;
  /** true justo después de un login con contraseña (no al recargar con la sesión guardada). */
  recienIngresado: boolean;
  /** Ya se mostró lo que había que mostrar al ingresar (ej. el aviso de configuración pendiente). */
  ingresoVisto: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth tiene que usarse dentro de <AuthProvider>.');
  return ctx;
}
