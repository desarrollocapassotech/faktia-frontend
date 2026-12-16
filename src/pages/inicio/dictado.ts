import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@/lib/toasts';

/** Lo que usamos del reconocimiento de voz del navegador (no viene en los tipos de TypeScript). */
interface Reconocedor {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type ConstructorReconocedor = new () => Reconocedor;

function constructor(): ConstructorReconocedor | undefined {
  const w = window as unknown as { SpeechRecognition?: ConstructorReconocedor; webkitSpeechRecognition?: ConstructorReconocedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/**
 * Hablar apretando un botón: mientras se escucha, `alEscuchar` recibe lo que va entendiendo; al
 * soltar, `alTerminar` recibe el texto final. Sin soporte del navegador (Firefox), `disponible` es false.
 */
export function useDictado(alEscuchar: (parcial: string) => void, alTerminar: (texto: string) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const [disponible] = useState(() => constructor() !== undefined);
  const actual = useRef<Reconocedor | null>(null);
  const avisos = useRef({ alEscuchar, alTerminar });
  useEffect(() => {
    avisos.current = { alEscuchar, alTerminar };
  });
  useEffect(() => () => actual.current?.abort(), []);

  const empezar = useCallback(() => {
    const Clase = constructor();
    if (!Clase || actual.current) return;
    const r = new Clase();
    r.lang = 'es-AR';
    r.continuous = true;
    r.interimResults = true;
    let texto = '';
    let fallo = false;
    r.onresult = (e) => {
      texto = Array.from(e.results, (res) => res[0]?.transcript ?? '').join('');
      avisos.current.alEscuchar(texto);
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      fallo = true;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast.error('No se pudo usar el micrófono.', 'Dale permiso al navegador para usar el micrófono y probá de nuevo.');
      else toast.error('No te pude escuchar.', 'Probá de nuevo o escribí la pregunta.');
    };
    r.onend = () => {
      actual.current = null;
      setEscuchando(false);
      if (fallo) avisos.current.alEscuchar('');
      else avisos.current.alTerminar(texto.trim());
    };
    actual.current = r;
    setEscuchando(true);
    try {
      r.start();
    } catch {
      actual.current = null;
      setEscuchando(false);
    }
  }, []);

  const terminar = useCallback(() => actual.current?.stop(), []);

  return { disponible, escuchando, empezar, terminar };
}
