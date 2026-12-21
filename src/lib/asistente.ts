import { useQuery } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import { useApi } from '@/lib/useApi';

export const CLAVE_ESTADO = ['asistente', 'estado'];

/** Lo de todos los días: va dentro del chat, debajo de la caja. */
export type Atajo = { id: string; titulo: string; icono: LucideIcon; ir: () => void };

/** Si el asistente está configurado en el servidor. Sin él, el Inicio muestra los botones grandes. */
export function useEstadoAsistente(habilitado = true) {
  const { pedir } = useApi();
  return useQuery({ queryKey: CLAVE_ESTADO, queryFn: () => pedir<{ disponible: boolean; restantes: number }>('/asistente'), retry: false, enabled: habilitado });
}
