import { useCallback } from 'react';
import { useAuth } from '@/auth/auth-context';
import { api, ApiError, API_URL } from './api';

type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function errorDeRespuesta(res: Response): Promise<ApiError> {
  const data = await res.json().catch(() => null);
  const msg = (data as { message?: unknown } | null)?.message;
  const texto = Array.isArray(msg) ? msg.join(' ') : typeof msg === 'string' ? msg : `Error ${res.status}`;
  return new ApiError(res.status, texto, data);
}

/** Cliente de la API con la sesión actual. */
export function useApi() {
  const { getToken, logout } = useAuth();

  const pedir = useCallback(
    <T>(ruta: string, method: Metodo = 'GET', body?: unknown, headers?: Record<string, string>) =>
      api<T>(ruta, { method, body, headers, token: getToken() }),
    [getToken],
  );

  const subir = useCallback(
    async <T>(
      ruta: string,
      campo: string,
      archivo: File,
      opciones: { method?: 'PUT' | 'POST'; campos?: Record<string, string | undefined> } = {},
    ): Promise<T> => {
      const form = new FormData();
      for (const [k, v] of Object.entries(opciones.campos ?? {})) if (v !== undefined) form.append(k, v);
      form.append(campo, archivo);
      const res = await fetch(`${API_URL}${ruta}`, {
        method: opciones.method ?? 'PUT',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: form,
      });
      if (!res.ok) {
        if (res.status === 401) logout();
        throw await errorDeRespuesta(res);
      }
      return (await res.json()) as T;
    },
    [getToken, logout],
  );

  /** Descarga un archivo autenticado (PDF) y dispara la descarga en el navegador. Con `body`, hace POST. */
  const descargar = useCallback(
    async (ruta: string, nombrePorDefecto: string, body?: unknown) => {
      const res = await fetch(`${API_URL}${ruta}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Authorization: `Bearer ${getToken()}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) {
        if (res.status === 401) logout();
        throw await errorDeRespuesta(res);
      }
      const nombre = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? nombrePorDefecto;
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    },
    [getToken, logout],
  );

  /**
   * Abre un archivo autenticado (PDF) en una pestaña nueva. La pestaña se abre en el click, antes del
   * `await`: si no, el navegador la bloquea como popup. Con `body`, hace POST.
   */
  const verEnPestana = useCallback(
    async (ruta: string, body?: unknown) => {
      const ventana = window.open('', '_blank');
      try {
        const res = await fetch(`${API_URL}${ruta}`, {
          method: body === undefined ? 'GET' : 'POST',
          headers: { Authorization: `Bearer ${getToken()}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (!res.ok) {
          if (res.status === 401) logout();
          throw await errorDeRespuesta(res);
        }
        const url = URL.createObjectURL(await res.blob());
        if (ventana) ventana.location.href = url;
        else window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } catch (err) {
        ventana?.close();
        throw err;
      }
    },
    [getToken, logout],
  );

  /** Trae un archivo autenticado (PDF) como `File`, con el nombre que manda el backend (para compartirlo). */
  const traerArchivo = useCallback(
    async (ruta: string, nombrePorDefecto: string): Promise<File> => {
      const res = await fetch(`${API_URL}${ruta}`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!res.ok) {
        if (res.status === 401) logout();
        throw await errorDeRespuesta(res);
      }
      const nombre = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? nombrePorDefecto;
      const blob = await res.blob();
      return new File([blob], nombre, { type: blob.type || 'application/pdf' });
    },
    [getToken, logout],
  );

  /** POST autenticado que devuelve un archivo (la imagen de una dirección web, para la foto de un material). */
  const traerArchivoPost = useCallback(
    async (ruta: string, body: unknown, nombre: string): Promise<File> => {
      const res = await fetch(`${API_URL}${ruta}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        if (res.status === 401) logout();
        throw await errorDeRespuesta(res);
      }
      const blob = await res.blob();
      return new File([blob], nombre, { type: blob.type });
    },
    [getToken, logout],
  );

  /** Trae una imagen autenticada como object URL (para previsualizar el logo). */
  const imagen = useCallback(
    async (ruta: string): Promise<string | null> => {
      const res = await fetch(`${API_URL}${ruta}`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!res.ok) return null;
      return URL.createObjectURL(await res.blob());
    },
    [getToken],
  );

  return { pedir, subir, descargar, verEnPestana, traerArchivo, traerArchivoPost, imagen };
}
