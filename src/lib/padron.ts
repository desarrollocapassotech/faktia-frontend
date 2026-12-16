import { useMutation } from '@tanstack/react-query';
import type { CondicionIva } from './tipos';
import { useApi } from './useApi';

export interface DatosPadron {
  cuit: string;
  razonSocial: string;
  domicilio: string | null;
  condicionIva: CondicionIva | null;
}

/** Si lo escrito ya tiene los 11 dígitos de un CUIT. */
export const cuitCompleto = (cuit: string) => cuit.replace(/\D/g, '').length === 11;

/** Busca un CUIT en el padrón de ARCA para completar los datos de un cliente o de un proveedor. `mutate(cuit)`. */
export function useBuscarPadron(onDatos: (d: DatosPadron) => void) {
  const { pedir } = useApi();
  return useMutation({
    meta: { exito: 'Datos cargados desde el padrón de ARCA.', error: 'No se pudo consultar el padrón.' },
    mutationFn: (cuit: string) => pedir<DatosPadron>(`/clientes/padron/${encodeURIComponent(cuit.replace(/[-.\s]/g, ''))}`),
    onSuccess: onDatos,
  });
}
