import { API_URL } from './api';

/**
 * Entorno que no es producción. QA se marca con `VITE_ENTORNO=qa` en el servicio de Render que
 * publica `develop`; corriendo con `npm run dev` es Local. En producción no hay nada que avisar.
 */
export type Entorno = { nombre: string; apiUrl: string; baseDeDatos?: string };

function entornoActual(): Entorno | null {
  const marcado = (import.meta.env.VITE_ENTORNO ?? '').trim().toLowerCase();
  const nombre = marcado === 'qa' ? 'QA' : import.meta.env.DEV ? 'Local' : null;
  if (!nombre) return null;
  return { nombre, apiUrl: API_URL, baseDeDatos: import.meta.env.VITE_NEON_BRANCH || undefined };
}

export const ENTORNO = entornoActual();
