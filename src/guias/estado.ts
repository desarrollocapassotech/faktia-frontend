import { useSyncExternalStore } from 'react';
import { guardar, leer } from '@/lib/storage';
import type { Guia } from './tipos';

// Qué guía está abierta. Almacén global (como lib/confirmar.ts): la abren el botón "¿Cómo se usa?" de
// la barra y el de los modales, y la dibuja <Guias /> (components/Guias.tsx).

export interface GuiaAbierta {
  guia: Guia;
  /** Dónde se buscan las partes a marcar: la pantalla o el modal. */
  raiz: HTMLElement;
  /** Se abrió sola, por ser la primera vez en la pantalla. */
  sola: boolean;
  /** Solo los pasos de una tarjeta (AyudaTarjeta): no cuenta como vista la guía entera. */
  parcial?: boolean;
}

let actual: GuiaAbierta | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

export function abrirGuia(guia: GuiaAbierta) {
  actual = guia;
  avisar();
}

export function cerrarGuia() {
  if (!actual) return;
  actual = null;
  avisar();
}

function suscribir(f: () => void) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export function useGuiaAbierta(): GuiaAbierta | null {
  return useSyncExternalStore(suscribir, () => actual);
}

// Qué tarjetas de la pantalla tienen ayuda propia: id de la tarjeta → sus pasos. Lo mantiene <Guias />.
let ayudas = new Map<string, Guia>();

export function ponerAyudas(nuevas: Map<string, Guia>) {
  ayudas = nuevas;
  avisar();
}

export const ayudaDe = (id: string): Guia | undefined => ayudas.get(id);

export function useTieneAyuda(id: string): boolean {
  return useSyncExternalStore(suscribir, () => ayudas.has(id));
}

/** Lo que recuerda este dispositivo de cada usuario. */
interface Memoria {
  vistas: string[];
  /** false: la persona pidió que no se abran más solas. */
  solas: boolean;
}

const clave = (usuarioId: string) => `faktia.guias.${usuarioId}`;

export function leerMemoria(usuarioId: string): Memoria {
  try {
    const m = JSON.parse(leer(clave(usuarioId)) ?? 'null') as Partial<Memoria> | null;
    return { vistas: Array.isArray(m?.vistas) ? m.vistas : [], solas: m?.solas !== false };
  } catch {
    return { vistas: [], solas: true };
  }
}

export function marcarVista(usuarioId: string, id: string) {
  const m = leerMemoria(usuarioId);
  if (!m.vistas.includes(id)) guardar(clave(usuarioId), JSON.stringify({ ...m, vistas: [...m.vistas, id] }));
}

export function abrirSolas(usuarioId: string, solas: boolean) {
  guardar(clave(usuarioId), JSON.stringify({ ...leerMemoria(usuarioId), solas }));
}
