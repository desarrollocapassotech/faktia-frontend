import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { hayCambiosSinGuardar, llevaSinAviso, preguntarSalida } from '@/lib/cambios';

/** Frena el cambio de pantalla (menú, enlaces, "atrás") si hay algo sin guardar y pregunta. Se monta una vez en main.tsx. */
export function AvisoCambios() {
  const bloqueo = useBlocker(({ nextLocation }) => !llevaSinAviso(nextLocation.state) && hayCambiosSinGuardar());

  useEffect(() => {
    if (bloqueo.state !== 'blocked') return;
    let vigente = true;
    void preguntarSalida().then((ok) => {
      if (!vigente) return;
      if (ok) bloqueo.proceed();
      else bloqueo.reset();
    });
    return () => {
      vigente = false;
    };
  }, [bloqueo]);

  return null;
}
