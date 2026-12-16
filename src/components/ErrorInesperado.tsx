import { Boton } from './ui';

/** Lo que se ve si una pantalla falla al dibujarse (en lugar del mensaje técnico del router). */
export function ErrorInesperado() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="fk-subtitulo">Algo salió mal</h1>
      <p className="text-sm text-fk-gris-texto">Recargá la página para seguir.</p>
      <Boton onClick={() => window.location.reload()}>Recargar</Boton>
    </main>
  );
}
