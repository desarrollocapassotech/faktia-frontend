import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { confirmar } from './confirmar';

// Aviso de cambios sin guardar. Cada formulario declara sus valores con `useCambiosSinGuardar`; si hay
// algo cargado, se avisa al cerrar la pestaña (lo muestra el navegador, con su propio texto) y al ir a
// otra pantalla (<AvisoCambios />, montado en main.tsx) y al cerrar un modal (`Modal` y `BotonCancelar`).
//
//   useCambiosSinGuardar([nombre, importe], guardar);

type Formulario = { sucio: boolean; guardando: boolean };
/** Lo que se usa de la mutación que guarda (o un objeto equivalente si no es una mutación). */
type Guardado = { isPending: boolean; isSuccess?: boolean; submittedAt?: number };

const formularios = new Map<object, Formulario>();

/** Para navegaciones que no pierden nada: `navigate(ruta, { state: SIN_AVISO })` (ej.: después de eliminar). */
export const SIN_AVISO = { sinAviso: true };

export function llevaSinAviso(state: unknown): boolean {
  return Boolean((state as { sinAviso?: boolean } | null)?.sinAviso);
}

/** Si al cambiar de pantalla se pierde algo. Mientras se guarda no cuenta: lo cargado ya salió para el servidor. */
export function hayCambiosSinGuardar(): boolean {
  return [...formularios.values()].some((f) => f.sucio && !f.guardando);
}

function alCerrarPestana(e: BeforeUnloadEvent) {
  e.preventDefault();
  e.returnValue = ''; // lo piden los navegadores viejos
}

/** El navegador solo tiene el aviso puesto mientras hay algo para perder. */
function actualizarAvisoPestana() {
  if ([...formularios.values()].some((f) => f.sucio)) window.addEventListener('beforeunload', alCerrarPestana);
  else window.removeEventListener('beforeunload', alCerrarPestana);
}

/** Pregunta antes de salir si hay cambios sin guardar. `true`: se puede salir. */
export async function confirmarSalida(): Promise<boolean> {
  return !hayCambiosSinGuardar() || preguntarSalida();
}

export function preguntarSalida(): Promise<boolean> {
  return confirmar({
    titulo: '¿Salir sin guardar?',
    mensaje: 'Vas a perder lo que cargaste.',
    accion: 'Salir sin guardar',
    cancelar: 'Seguir acá',
    peligro: true,
  });
}

/**
 * Para cerrar un modal: pregunta antes si tiene algo cargado. Mira solo sus formularios: los que ya
 * estaban cuando se abrió (la pantalla, otro modal debajo) siguen abiertos y no pierden nada.
 */
export function useCierreConAviso() {
  const anteriores = useRef<Set<object>>(new Set());
  // Antes que los efectos que anotan los formularios de este modal.
  useLayoutEffect(() => {
    anteriores.current = new Set(formularios.keys());
  }, []);
  return useCallback(async (cerrar: () => void) => {
    const sePierde = [...formularios].some(([k, f]) => !anteriores.current.has(k) && f.sucio && !f.guardando);
    if (!sePierde || (await preguntarSalida())) cerrar();
  }, []);
}

/**
 * Declara los valores de un formulario para avisar si se van a perder. Se comparan con los que tenía al
 * abrirse (o al guardarse por última vez): volver todo atrás cuenta como sin cambios.
 */
export function useCambiosSinGuardar(valores: unknown, guardado?: Guardado) {
  const actual = JSON.stringify(valores);
  const base = useRef(actual);
  const tocado = useRef(false);
  const ultimoGuardado = useRef(0);
  const clave = useRef({});

  // Lo que se completa solo al abrir (sugerencias, catálogos que terminan de cargar) no es del usuario.
  useEffect(() => {
    const alTocar = (e: Event) => {
      if ((e.target as Element | null)?.closest?.('main, [role="dialog"]')) tocado.current = true;
    };
    const eventos = ['input', 'change', 'click'] as const;
    eventos.forEach((t) => document.addEventListener(t, alTocar, true));
    return () => eventos.forEach((t) => document.removeEventListener(t, alTocar, true));
  }, []);

  const guardando = Boolean(guardado?.isPending);
  const guardadoEn = guardado?.isSuccess ? (guardado.submittedAt ?? 0) : 0;
  useEffect(() => {
    const recienGuardado = guardadoEn !== 0 && guardadoEn !== ultimoGuardado.current;
    if (recienGuardado) ultimoGuardado.current = guardadoEn;
    if (recienGuardado || !tocado.current) base.current = actual;
    formularios.set(clave.current, { sucio: actual !== base.current, guardando });
    actualizarAvisoPestana();
  }, [actual, guardando, guardadoEn]);

  useEffect(() => {
    const k = clave.current;
    return () => {
      formularios.delete(k);
      actualizarAvisoPestana();
    };
  }, []);
}
