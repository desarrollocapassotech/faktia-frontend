import type { useEmpresa } from '@/lib/modulos';
import type { Localizador } from './localizar';

/** Lo que cambia de una empresa a otra: módulos y cómo llama a sus proyectos ("obra", "proyecto"). */
export type ContextoGuia = ReturnType<typeof useEmpresa>;

export interface PasoGuia {
  titulo: string;
  /** Una o dos frases cortas, como se lo dirías a alguien al lado. */
  texto: string;
  /** Qué se marca en la pantalla. Sin esto, el paso va en el centro. Si no está a la vista, el paso se saltea. */
  en?: Localizador;
}

export interface Guia {
  /** Identifica la guía para recordar que ya se vio. No cambiarlo. */
  id: string;
  pasos: (e: ContextoGuia) => PasoGuia[];
}

export interface GuiaPantalla extends Guia {
  /** Ruta de App.tsx (admite `:id`). */
  ruta: string;
  /** Para las rutas con más de una pantalla (pestañas, pasos): si es esta la que se ve. */
  cuando?: () => boolean;
  /** Pasos que solo se ven con el "?" de su tarjeta, sin sumarse al recorrido de la pantalla. */
  deTarjetas?: (raiz: HTMLElement) => PasoGuia[];
}

export interface GuiaModal extends Guia {
  /** Título del modal. */
  modal: RegExp;
}
