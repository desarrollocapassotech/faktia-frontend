/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  /** `qa` en el servicio de Render que publica develop: muestra la etiqueta de entorno. */
  readonly VITE_ENTORNO?: string;
  /** Rama de Neon, solo para el detalle de la etiqueta de entorno. */
  readonly VITE_NEON_BRANCH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
