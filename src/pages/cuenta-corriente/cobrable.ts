import type { MovimientoCc } from '@/lib/tipos';

/** Lo que se cobra con un recibo desde la cuenta: deudas pendientes sin proyecto (las de proyecto se cobran en el proyecto). */
export function cobrable(m: MovimientoCc): boolean {
  return m.tipo === 'DEBE' && Number(m.pendiente) > 0 && !m.proyecto && !m.anulado;
}
