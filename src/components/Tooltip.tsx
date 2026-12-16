import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

// El cartelito que aparece al pasar el mouse (o al llegar con el teclado), igual en todo el sistema. Hay uno
// solo, montado en main.tsx: cualquier elemento lo muestra con `data-tooltip="Texto"`, sin componentes extra.
// No se usa `title`, que dibuja el del navegador. Un texto cortado con "…" se muestra entero sin marcar nada.

/** Cuánto hay que quedarse quieto para que aparezca. Al pasar de uno a otro, aparece enseguida. */
const ESPERA_MS = 400;
const SEGUIDO_MS = 300;
const SEPARACION = 8;
/** De algo más ancho (una fila de tabla) no se centra: aparece donde está el mouse. */
const ANCHO_GRANDE = 320;

type Cartel = { ancla: HTMLElement; texto: string; mouseX: number | null };

function estaCortado(el: HTMLElement): boolean {
  const recortaAncho = el.scrollWidth > el.clientWidth;
  const recortaAlto = el.scrollHeight > el.clientHeight;
  if ((!recortaAncho && !recortaAlto) || el.matches('input, select, textarea')) return false;
  const estilo = getComputedStyle(el);
  return (recortaAncho && estilo.textOverflow === 'ellipsis' && estilo.overflowX !== 'visible') || (recortaAlto && Number(estilo.webkitLineClamp) > 0);
}

/** El elemento más cercano con algo para mostrar, desde donde está el mouse hacia afuera. */
function buscar(desde: EventTarget | null): { ancla: HTMLElement; texto: string } | null {
  for (let el = desde instanceof Element ? desde : null; el && el !== document.body; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const propio = el.dataset.tooltip;
    if (propio) return { ancla: el, texto: propio };
    if (estaCortado(el)) return { ancla: el, texto: (el.textContent ?? '').trim() };
  }
  return null;
}

export function Tooltip() {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [cartel, setCartel] = useState<Cartel | null>(null);

  useEffect(() => {
    let actual: HTMLElement | null = null;
    let mouseX = 0;
    let espera = 0;
    let visible = false;
    let ocultadoEn = 0;

    const ocultar = () => {
      window.clearTimeout(espera);
      if (visible) ocultadoEn = performance.now();
      visible = false;
      setCartel(null);
    };
    const mostrar = (ancla: HTMLElement, texto: string, conMouse: boolean) => {
      if (!ancla.isConnected) return;
      visible = true;
      setCartel({ ancla, texto, mouseX: conMouse ? mouseX : null });
    };
    const entrar = (e: PointerEvent) => {
      // Con el dedo no hay "pasar por encima": el cartel taparía lo que se toca.
      if (e.pointerType === 'touch') return;
      mouseX = e.clientX;
      const hallado = buscar(e.target);
      if (hallado?.ancla === actual) return;
      const seguido = visible || performance.now() - ocultadoEn < SEGUIDO_MS;
      ocultar();
      actual = hallado?.ancla ?? null;
      if (hallado) espera = window.setTimeout(() => mostrar(hallado.ancla, hallado.texto, true), seguido ? 60 : ESPERA_MS);
    };
    const mover = (e: PointerEvent) => {
      mouseX = e.clientX;
    };
    const salir = () => {
      ocultar();
      actual = null;
    };
    const enfocar = (e: FocusEvent) => {
      const el = e.target;
      // Solo al llegar con el teclado, y no en los campos: estorbaría al escribir.
      if (!(el instanceof HTMLElement) || !el.matches(':focus-visible:not(input, select, textarea, [contenteditable])')) return;
      const hallado = buscar(el);
      if (!hallado || hallado.ancla !== el) return;
      ocultar();
      mostrar(hallado.ancla, hallado.texto, false);
    };

    const raiz = document.documentElement;
    document.addEventListener('pointerover', entrar);
    document.addEventListener('pointermove', mover);
    raiz.addEventListener('pointerleave', salir);
    document.addEventListener('focusin', enfocar);
    document.addEventListener('focusout', ocultar);
    // Al hacer clic o escribir ya no hace falta, y al desplazar quedaría lejos de lo suyo.
    document.addEventListener('pointerdown', ocultar, true);
    document.addEventListener('keydown', ocultar, true);
    window.addEventListener('scroll', ocultar, true);
    window.addEventListener('resize', ocultar);
    window.addEventListener('blur', salir);
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener('pointerover', entrar);
      document.removeEventListener('pointermove', mover);
      raiz.removeEventListener('pointerleave', salir);
      document.removeEventListener('focusin', enfocar);
      document.removeEventListener('focusout', ocultar);
      document.removeEventListener('pointerdown', ocultar, true);
      document.removeEventListener('keydown', ocultar, true);
      window.removeEventListener('scroll', ocultar, true);
      window.removeEventListener('resize', ocultar);
      window.removeEventListener('blur', salir);
    };
  }, []);

  // Arriba del elemento; si no entra, abajo. Nunca se sale de la pantalla.
  useLayoutEffect(() => {
    const caja = ref.current;
    if (!cartel || !caja) return;
    const { ancla, texto, mouseX } = cartel;
    const a = ancla.getBoundingClientRect();
    const ancho = caja.offsetWidth;
    const alto = caja.offsetHeight;
    let x: number;
    let y: number;
    if (ancla.dataset.tooltipLado === 'derecha') {
      x = a.right + SEPARACION;
      y = a.top + (a.height - alto) / 2;
    } else {
      const centro = mouseX !== null && a.width > ANCHO_GRANDE ? mouseX : a.left + a.width / 2;
      x = centro - ancho / 2;
      y = a.top - alto - SEPARACION;
      if (y < SEPARACION) y = a.bottom + SEPARACION;
    }
    caja.style.left = `${Math.round(Math.max(SEPARACION, Math.min(x, document.documentElement.clientWidth - ancho - SEPARACION)))}px`;
    caja.style.top = `${Math.round(Math.max(SEPARACION, Math.min(y, window.innerHeight - alto - SEPARACION)))}px`;
    // Para lectores de pantalla, solo si dice algo que el elemento no dice ya.
    if (ancla.hasAttribute('aria-describedby') || texto === ancla.getAttribute('aria-label') || texto === ancla.textContent?.trim()) return;
    ancla.setAttribute('aria-describedby', id);
    return () => ancla.removeAttribute('aria-describedby');
  }, [cartel, id]);

  if (!cartel) return null;
  return (
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="fk-tooltip pointer-events-none fixed top-0 left-0 z-[500] w-max max-w-72 rounded-fk bg-fk-grafito px-2.5 py-1.5 text-[13px] leading-snug font-medium break-words text-fk-blanco"
    >
      {cartel.texto}
    </div>
  );
}
