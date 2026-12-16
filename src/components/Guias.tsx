import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { CircleHelp, X } from 'lucide-react';
import { guiaDePantalla } from '@/guias';
import { abrirGuia, abrirSolas, cerrarGuia, leerMemoria, marcarVista, ponerAyudas, useGuiaAbierta, type GuiaAbierta } from '@/guias/estado';
import { boton, enElMarco, seVe } from '@/guias/localizar';
import type { Guia, PasoGuia } from '@/guias/tipos';
import { useEmpresa } from '@/lib/modulos';
import { claseBoton } from './estilos';
import { Boton } from './ui';

const ETIQUETA_BOTON = '¿Cómo se usa?';

/** Abre la guía de la pantalla que se está viendo. Va en la barra de arriba (y en la del celular). */
export function BotonGuia({ className = '', soloIcono }: { className?: string; soloIcono?: boolean }) {
  const { pathname } = useLocation();
  function abrir() {
    const guia = guiaDePantalla(pathname);
    const raiz = document.querySelector('main');
    if (guia && raiz) abrirGuia({ guia, raiz, sola: false });
  }
  return (
    <button type="button" onClick={abrir} aria-label={ETIQUETA_BOTON} data-tooltip="Ver la guía de esta pantalla" className={className}>
      <CircleHelp className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
      {!soloIcono && <span className="whitespace-nowrap">{ETIQUETA_BOTON}</span>}
    </button>
  );
}

const ESPERA_AYUDAS_MS = 200;

/**
 * Busca a qué tarjeta de la pantalla pertenece cada paso de su guía, para que cada una muestre su "?"
 * (AyudaTarjeta). Se rehace cuando la pantalla cambia: al cargar, al cambiar de pestaña o al aparecer un campo.
 */
function useAyudasDeTarjetas(pathname: string) {
  const empresa = useEmpresa();
  const empresaRef = useRef(empresa);
  useEffect(() => {
    empresaRef.current = empresa;
  });
  useEffect(() => {
    const raiz = document.querySelector('main');
    if (!raiz) return;
    let espera = 0;
    let firma = '';
    function buscarAyudas() {
      const guia = guiaDePantalla(pathname);
      const porTarjeta = new Map<string, PasoGuia[]>();
      for (const paso of guia ? [...guia.pasos(empresaRef.current), ...(guia.deTarjetas?.(raiz!) ?? [])] : []) {
        const id = paso.en?.(raiz!)?.closest<HTMLElement>('[data-tarjeta]')?.dataset.tarjeta;
        if (id) porTarjeta.set(id, [...(porTarjeta.get(id) ?? []), paso]);
      }
      const nueva = JSON.stringify([...porTarjeta].map(([id, pasos]) => [id, pasos.map((p) => p.titulo)]));
      if (nueva === firma) return;
      firma = nueva;
      ponerAyudas(new Map([...porTarjeta].map(([id, pasos]): [string, Guia] => [id, { id: guia!.id, pasos: () => pasos }])));
    }
    function programar() {
      window.clearTimeout(espera);
      espera = window.setTimeout(buscarAyudas, ESPERA_AYUDAS_MS);
    }
    const observador = new MutationObserver(programar);
    observador.observe(raiz, { childList: true, subtree: true });
    window.addEventListener('resize', programar);
    programar();
    return () => {
      window.clearTimeout(espera);
      observador.disconnect();
      window.removeEventListener('resize', programar);
      ponerAyudas(new Map());
    };
  }, [pathname]);
}

const ESPERA_MS = 300;
/** Si en este tiempo la pantalla no terminó de cargar (o hay un modal abierto), la guía no se abre sola. */
const LIMITE_MS = 15_000;

/**
 * Las guías de uso: la primera vez que se entra a una pantalla se abre sola; después, con el botón
 * "¿Cómo se usa?". Va montado una vez en cada marco (AppLayout y LayoutAdmin).
 */
export function Guias({ usuarioId }: { usuarioId: string | undefined }) {
  const { pathname, search } = useLocation();
  const abierta = useGuiaAbierta();
  useAyudasDeTarjetas(pathname);

  // Al cambiar de pantalla (o salir de la sesión), la guía de la anterior no tiene nada que marcar.
  useEffect(() => cerrarGuia, [pathname, search]);

  useEffect(() => {
    if (!usuarioId || !leerMemoria(usuarioId).solas) return;
    const desde = Date.now();
    const reloj = window.setInterval(() => {
      const raiz = document.querySelector('main');
      if (Date.now() - desde > LIMITE_MS) return parar();
      if (!raiz || raiz.querySelector('.fk-esqueleto') || document.querySelector('[role="dialog"]')) return;
      parar();
      const guia = guiaDePantalla(pathname);
      if (guia && !leerMemoria(usuarioId).vistas.includes(guia.id)) abrirGuia({ guia, raiz, sola: true });
    }, ESPERA_MS);
    // Si ya empezó a usar la pantalla, no se lo interrumpe: queda para la próxima.
    function alUsar(e: Event) {
      if ((e.target as HTMLElement).closest?.('main')) parar();
    }
    function parar() {
      window.clearInterval(reloj);
      document.removeEventListener('pointerdown', alUsar, true);
      document.removeEventListener('keydown', alUsar, true);
    }
    document.addEventListener('pointerdown', alUsar, true);
    document.addEventListener('keydown', alUsar, true);
    return parar;
  }, [usuarioId, pathname, search]);

  if (!abierta || !usuarioId) return null;
  return createPortal(<Recorrido key={abierta.guia.id} abierta={abierta} usuarioId={usuarioId} />, document.body);
}

interface Caja {
  top: number;
  left: number;
  width: number;
  height: number;
}

const AIRE = 6; // entre lo marcado y el borde del recuadro
const SEPARACION = 12; // entre el recuadro y la tarjeta
const MARGEN = 12; // de la tarjeta al borde de la ventana
const esCelular = () => !window.matchMedia('(min-width: 640px)').matches;
const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/** Dónde va la tarjeta para no tapar lo marcado: abajo, arriba, a un costado o, si no entra, en la esquina. */
function ubicar(caja: Caja | null, ancho: number, alto: number): { top: number; left: number } {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const centrado = (vw - ancho) / 2;
  if (!caja) return { top: Math.max(MARGEN, (vh - alto) / 2), left: centrado };
  const abajo = caja.top + caja.height + SEPARACION;
  const arriba = caja.top - SEPARACION - alto;
  if (esCelular()) {
    const enElPie = vh - alto - MARGEN;
    // Al pie, salvo que tape lo marcado y arriba haya lugar.
    return { top: caja.top + caja.height > enElPie && arriba >= MARGEN ? MARGEN : enElPie, left: centrado };
  }
  const left = limitar(caja.left, MARGEN, vw - ancho - MARGEN);
  if (abajo + alto <= vh - MARGEN) return { top: abajo, left };
  if (arriba >= MARGEN) return { top: arriba, left };
  const top = limitar(caja.top, MARGEN, vh - alto - MARGEN);
  const derecha = caja.left + caja.width + SEPARACION;
  if (derecha + ancho <= vw - MARGEN) return { top, left: derecha };
  const izquierda = caja.left - SEPARACION - ancho;
  if (izquierda >= MARGEN) return { top, left: izquierda };
  return { top: vh - alto - MARGEN, left: vw - ancho - MARGEN };
}

/** Deja lo marcado a la vista; si es alto (o en celular, donde la tarjeta va al pie), desde arriba. */
function traerALaVista(el: HTMLElement) {
  const alto = el.getBoundingClientRect().height;
  const desdeArriba = esCelular() || alto > window.innerHeight * 0.45;
  const previo = el.style.scrollMarginTop;
  el.style.scrollMarginTop = '80px'; // deja libre la barra fija de arriba
  el.scrollIntoView({ block: desdeArriba ? 'start' : 'center', inline: 'nearest' });
  el.style.scrollMarginTop = previo;
}

function Recorrido({ abierta, usuarioId }: { abierta: GuiaAbierta; usuarioId: string }) {
  const { guia, raiz, sola, parcial } = abierta;
  const empresa = useEmpresa();
  const id = useId();
  // Los pasos se resuelven al abrir: lo que no está en la pantalla (por permisos, por falta de datos) no se explica.
  const [pasos] = useState<PasoGuia[]>(() => {
    const visibles = guia.pasos(empresa).filter((p) => !p.en || p.en(raiz));
    // La primera guía de todas termina mostrando dónde volver a verlas.
    if (sola && leerMemoria(usuarioId).vistas.length === 0)
      visibles.push({ titulo: 'Si te olvidás de algo', texto: 'Tocá acá en cualquier pantalla y te la explicamos de nuevo.', en: enElMarco(boton(ETIQUETA_BOTON)) });
    return visibles;
  });
  const [indice, setIndice] = useState(0);
  const [solas, setSolas] = useState(() => leerMemoria(usuarioId).solas);
  const [caja, setCaja] = useState<Caja | null>(null);
  const [lugar, setLugar] = useState<{ top: number; left: number } | null>(null);
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const siguienteRef = useRef<HTMLButtonElement>(null);
  const paso = pasos[indice];
  const ultimo = indice === pasos.length - 1;

  const avanzar = useCallback(() => (ultimo ? cerrarGuia() : setIndice((i) => i + 1)), [ultimo]);
  const volver = useCallback(() => setIndice((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    if (!parcial) marcarVista(usuarioId, guia.id);
  }, [usuarioId, guia.id, parcial]);

  // Al cerrar, el foco vuelve a donde estaba.
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    return () => previo?.focus?.({ preventScroll: true });
  }, []);

  // Recién con la tarjeta ubicada: mientras está oculta no puede tomar el foco.
  const ubicada = lugar !== null;
  useEffect(() => {
    if (ubicada) siguienteRef.current?.focus({ preventScroll: true });
  }, [indice, ubicada]);

  // Sigue a lo marcado mientras dura el paso: la página puede moverse o terminar de acomodarse.
  useLayoutEffect(() => {
    let el = paso.en?.(raiz) ?? null;
    if (el) traerALaVista(el);
    let cuadro = 0;
    function medir() {
      if (paso.en && (!el?.isConnected || !seVe(el))) el = paso.en(raiz);
      const r = el?.getBoundingClientRect();
      const nueva = r ? { top: r.top - AIRE, left: r.left - AIRE, width: r.width + AIRE * 2, height: r.height + AIRE * 2 } : null;
      setCaja((c) => (c && nueva && c.top === nueva.top && c.left === nueva.left && c.width === nueva.width && c.height === nueva.height ? c : nueva));
      const t = tarjetaRef.current;
      if (t) {
        const l = ubicar(nueva, t.offsetWidth, t.offsetHeight);
        setLugar((v) => (v && v.top === l.top && v.left === l.left ? v : l));
      }
      cuadro = requestAnimationFrame(medir);
    }
    medir();
    return () => cancelAnimationFrame(cuadro);
  }, [paso, raiz]);

  // En captura y sin dejarlo pasar: con la guía abierta, Escape no cierra el modal de abajo.
  useEffect(() => {
    function alTeclear(e: KeyboardEvent) {
      if (e.key === 'Escape') cerrarGuia();
      else if (e.key === 'ArrowRight') avanzar();
      else if (e.key === 'ArrowLeft') volver();
      else if (e.key === 'Tab') {
        const botones = Array.from(tarjetaRef.current?.querySelectorAll<HTMLElement>('button') ?? []);
        const i = botones.indexOf(document.activeElement as HTMLElement);
        botones[(i + (e.shiftKey ? -1 : 1) + botones.length) % botones.length]?.focus();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    }
    window.addEventListener('keydown', alTeclear, true);
    return () => window.removeEventListener('keydown', alTeclear, true);
  }, [avanzar, volver]);

  function cambiarSolas() {
    abrirSolas(usuarioId, !solas);
    setSolas(!solas);
    if (solas) cerrarGuia();
  }

  return (
    // Por encima de los modales y del cargador de la esquina (350), por debajo de los avisos (400). Tapa la pantalla:
    // durante la guía no se toca nada sin querer.
    <div className="fixed inset-0 z-[360]">
      {caja ? (
        <div className="fk-guia-foco absolute rounded-fk" style={caja} aria-hidden />
      ) : (
        <div className="absolute inset-0 bg-fk-grafito/55" aria-hidden />
      )}
      <div
        ref={tarjetaRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-texto`}
        className="absolute w-[22.5rem] max-w-[calc(100vw-1.5rem)] rounded-fk-modal bg-fk-blanco shadow-fk-modal"
        style={lugar ?? { top: 0, left: 0, visibility: 'hidden' }}
      >
        <div key={indice} className="fk-guia-paso px-5 pt-3 pb-5" aria-live="polite">
          <div className="-mr-3 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-fk-gris-texto tabular-nums">
              {pasos.length > 1 && `Paso ${indice + 1} de ${pasos.length}`}
            </span>
            <button
              type="button"
              onClick={cerrarGuia}
              aria-label="Cerrar la guía"
              data-tooltip="Cerrar la guía"
              className="inline-flex h-10 w-10 items-center justify-center rounded-fk text-fk-gris-texto hover:bg-fk-niebla hover:text-fk-grafito"
            >
              <X className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          <h2 id={`${id}-titulo`} className="fk-subtitulo">
            {paso.titulo}
          </h2>
          <p id={`${id}-texto`} className="mt-2 text-base text-fk-grafito">
            {paso.texto}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            {indice > 0 && (
              <Boton variante="terciario" onClick={volver}>
                Anterior
              </Boton>
            )}
            <button ref={siguienteRef} type="button" onClick={avanzar} className={claseBoton('secundario')}>
              {ultimo ? 'Listo' : 'Siguiente'}
            </button>
          </div>
          {indice === 0 && !parcial && (sola || !solas) && (
            <button type="button" onClick={cambiarSolas} className="mt-2 -mb-2 min-h-10 text-left text-[13px] font-medium text-fk-gris-texto underline underline-offset-2 hover:text-fk-fiordo">
              {solas ? 'No abrir más las guías solas' : 'Volver a abrir las guías solas la primera vez'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
