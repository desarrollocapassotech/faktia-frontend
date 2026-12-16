import { useEffect, useRef, useState, type RefObject } from 'react';
import { EVENTO_CAMBIO, EVENTO_ERROR, mensajeInvalido, type Control } from './erroresDeCampo';

/**
 * Error que muestra un campo: el de la validación del navegador (en lugar de su globito) o el que le manda
 * `marcarErrores`. Se va al corregirlo. Los eventos se escuchan en el DOM y no con React: un modal abierto
 * desde el campo (crear un cliente) está adentro para React, y sus errores no son de este campo.
 */
export function useErrorDeCampo(ref: RefObject<HTMLElement | null>): string | null {
  const [error, setError] = useState<string | null>(null);
  const invalido = useRef<Control | null>(null);

  useEffect(() => {
    const campo = ref.current;
    if (!campo) return;
    const limpiar = () => {
      invalido.current = null;
      setError(null);
    };
    const alFallar = (e: Event) => {
      const control = e.target as Control;
      // Sin el globito, el navegador tampoco lleva el foco al primero que falta: se hace acá.
      e.preventDefault();
      invalido.current = control;
      setError(mensajeInvalido(control));
      if (control.form?.querySelector(':is(input, select, textarea):invalid') === control) control.focus();
    };
    const alMarcar = (e: Event) => {
      invalido.current = null;
      setError((e as CustomEvent<string>).detail);
    };
    const cambios = ['input', 'change', EVENTO_CAMBIO];
    campo.addEventListener('invalid', alFallar, true);
    campo.addEventListener(EVENTO_ERROR, alMarcar);
    for (const c of cambios) campo.addEventListener(c, limpiar);
    return () => {
      campo.removeEventListener('invalid', alFallar, true);
      campo.removeEventListener(EVENTO_ERROR, alMarcar);
      for (const c of cambios) campo.removeEventListener(c, limpiar);
    };
  }, [ref]);

  // Si se completó de otra forma (ej.: tildando "Importe total"), tampoco queda el error. Va en cada render a
  // propósito: el valor puede cambiar sin ningún evento; solo actualiza si había un error.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (invalido.current?.validity.valid) {
      invalido.current = null;
      setError(null);
    }
  });

  return error;
}
