import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { SelectorBuscable } from '@/components/ui';
import type { Cliente } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { ClienteModal } from './ClienteModal';

const orden = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' });

/** Elegir un cliente, buscándolo, o crearlo ahí mismo. `onChange` trae el cliente entero (null si se sacó). */
export function SelectorCliente({
  value,
  onChange,
  actual,
  placeholder = 'Elegí un cliente',
  consumidorFinal,
  sinCrear,
  disabled,
  required,
}: {
  value: string;
  onChange: (id: string, cliente: Cliente | null) => void;
  /** El que ya estaba elegido al abrir: puede estar inactivo y no venir en la lista. */
  actual?: { id: string; razonSocial: string } | null;
  placeholder?: string;
  /** El alta arranca como consumidor final (sin pedir documento). */
  consumidorFinal?: boolean;
  sinCrear?: boolean;
  disabled?: boolean;
  required?: boolean;
}) {
  const { pedir } = useApi();
  const clientes = useQuery({ queryKey: ['clientes', { q: '', inactivos: false }], queryFn: () => pedir<Cliente[]>('/clientes?') });
  const [alta, setAlta] = useState<string | null>(null);
  const [creado, setCreado] = useState<Cliente | null>(null);
  const opciones = useMemo(() => {
    const lista: Array<{ id: string; razonSocial: string }> = [...(clientes.data ?? [])];
    for (const c of [actual, creado]) if (c && !lista.some((x) => x.id === c.id)) lista.push(c);
    return lista.map((c) => ({ value: c.id, label: c.razonSocial })).sort(orden);
  }, [clientes.data, actual, creado]);
  return (
    <>
      <SelectorBuscable
        value={value}
        onChange={(id) => onChange(id, clientes.data?.find((c) => c.id === id) ?? (creado?.id === id ? creado : null))}
        opciones={opciones}
        placeholder={placeholder}
        placeholderBusqueda="Buscar cliente…"
        aria-label="Cliente"
        disabled={disabled}
        required={required}
        onCrear={sinCrear ? undefined : setAlta}
        textoCrear="Nuevo cliente"
      />
      {alta !== null && (
        <ClienteModal
          abierto
          valoresIniciales={{ razonSocial: alta, ...(consumidorFinal ? { tipoDocumento: 'CONSUMIDOR_FINAL', condicionIva: 'CONSUMIDOR_FINAL' } : {}) }}
          onCerrar={() => setAlta(null)}
          onGuardado={(c) => {
            setCreado(c);
            onChange(c.id, c);
          }}
        />
      )}
    </>
  );
}
