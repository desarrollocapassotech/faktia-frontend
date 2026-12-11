import { createContext, useCallback, useContext } from 'react';
import { api } from '@/lib/api';
import type { Administrador } from './tipos';

export interface SesionAdmin {
  estado: 'cargando' | 'anonimo' | 'autenticado';
  administrador: Administrador | null;
  token: string | null;
  ingresar: (email: string, password: string) => Promise<void>;
  salir: () => void;
}

export const ContextoAdmin = createContext<SesionAdmin | null>(null);

export function useAdmin(): SesionAdmin {
  const ctx = useContext(ContextoAdmin);
  if (!ctx) throw new Error('useAdmin tiene que usarse dentro de <ProveedorAdmin>.');
  return ctx;
}

type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** Cliente de la API con la sesión del administrador. Un 401 cierra solo la sesión del panel. */
export function useApiAdmin() {
  const { token, salir } = useAdmin();
  const pedir = useCallback(<T,>(ruta: string, method: Metodo = 'GET', body?: unknown) => api<T>(`/admin${ruta}`, { method, body, token, alNoAutorizado: salir }), [token, salir]);
  return { pedir };
}
