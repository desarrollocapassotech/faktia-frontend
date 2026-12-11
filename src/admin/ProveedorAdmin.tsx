import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { borrar, guardar, leer } from '@/lib/storage';
import { ContextoAdmin, type SesionAdmin } from './contexto';
import type { Administrador } from './tipos';

/** Clave propia: la sesión del panel convive con la de una empresa sin pisarse. */
const CLAVE_TOKEN = 'faktia.admin.sesion';

export function ProveedorAdmin({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => leer(CLAVE_TOKEN));
  const [administrador, setAdministrador] = useState<Administrador | null>(null);
  const [estado, setEstado] = useState<SesionAdmin['estado']>(token ? 'cargando' : 'anonimo');

  const salir = useCallback(() => {
    borrar(CLAVE_TOKEN);
    setToken(null);
    setAdministrador(null);
    setEstado('anonimo');
  }, []);

  // Al abrir el panel con una sesión guardada, se confirma con el backend.
  useEffect(() => {
    if (!token || administrador) return;
    const controller = new AbortController();
    api<{ administrador: Administrador }>('/admin/auth/me', { token, signal: controller.signal, alNoAutorizado: salir })
      .then((r) => {
        setAdministrador(r.administrador);
        setEstado('autenticado');
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== 'AbortError') salir();
      });
    return () => controller.abort();
  }, [token, administrador, salir]);

  const ingresar = useCallback(async (email: string, password: string) => {
    const r = await api<{ accessToken: string; administrador: Administrador }>('/admin/auth/login', { method: 'POST', body: { email, password } });
    guardar(CLAVE_TOKEN, r.accessToken);
    setToken(r.accessToken);
    setAdministrador(r.administrador);
    setEstado('autenticado');
  }, []);

  const valor = useMemo<SesionAdmin>(() => ({ estado, administrador, token, ingresar, salir }), [estado, administrador, token, ingresar, salir]);
  return <ContextoAdmin.Provider value={valor}>{children}</ContextoAdmin.Provider>;
}
