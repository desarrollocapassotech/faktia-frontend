import { CircleHelp } from 'lucide-react';
import { abrirGuia, ayudaDe, useTieneAyuda } from '@/guias/estado';

const LUGARES = {
  /** Al lado del título. En celular el área que se toca es más grande que el ícono. */
  titulo: "relative before:absolute before:-inset-2 before:content-['']",
  /** Sin título: en la esquina, sobre el margen de la tarjeta. */
  esquina: 'absolute top-0 right-0',
};

/**
 * El "?" de una tarjeta: explica solo esa tarjeta, con los pasos de la guía de la pantalla que caen adentro.
 * Si no hay ninguno, no aparece. La tarjeta lleva `data-tarjeta={id}`.
 */
export function AyudaTarjeta({ id, lugar = 'esquina' }: { id: string; lugar?: keyof typeof LUGARES }) {
  const tiene = useTieneAyuda(id);
  if (!tiene) return null;
  function abrir() {
    const guia = ayudaDe(id);
    const raiz = document.querySelector('main');
    if (guia && raiz) abrirGuia({ guia, raiz, sola: false, parcial: true });
  }
  return (
    // No es un <button>: dentro de un <fieldset disabled> (un presupuesto que ya no se edita) quedaría apagado.
    <span
      role="button"
      tabIndex={0}
      onClick={abrir}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        abrir();
      }}
      aria-label="Ayuda de esta tarjeta"
      data-tooltip="Ayuda de esta tarjeta"
      className={`inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-fk text-fk-gris-texto opacity-45 transition-opacity hover:opacity-100 focus-visible:opacity-100 ${LUGARES[lugar]}`}
    >
      <CircleHelp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
    </span>
  );
}
