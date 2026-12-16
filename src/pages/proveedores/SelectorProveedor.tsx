import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { SelectorBuscable } from '@/components/ui';
import type { Proveedor } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { ProveedorModal } from './ProveedorModal';

type Elegible = Pick<Proveedor, 'id' | 'nombre'>;

/** Elegir un proveedor, buscándolo, o crearlo ahí mismo. `actual`: el que ya estaba (puede estar inactivo). */
export function SelectorProveedor({ value, onChange, actual }: { value: string; onChange: (id: string) => void; actual?: Elegible | null }) {
  const { pedir } = useApi();
  const proveedores = useQuery({ queryKey: ['proveedores', ''], queryFn: () => pedir<Proveedor[]>('/proveedores') });
  const [alta, setAlta] = useState<string | null>(null);
  const [creado, setCreado] = useState<Elegible | null>(null);
  const opciones = useMemo(() => {
    const lista: Elegible[] = [...(proveedores.data ?? [])];
    for (const p of [actual, creado]) if (p && !lista.some((x) => x.id === p.id)) lista.push(p);
    return lista.map((p) => ({ value: p.id, label: p.nombre }));
  }, [proveedores.data, actual, creado]);
  return (
    <>
      <SelectorBuscable
        value={value}
        onChange={onChange}
        opciones={opciones}
        placeholder="Sin proveedor"
        placeholderBusqueda="Buscar proveedor…"
        aria-label="Proveedor"
        onCrear={setAlta}
        textoCrear="Nuevo proveedor"
      />
      {alta !== null && (
        <ProveedorModal
          proveedor={null}
          nombreInicial={alta}
          onCerrar={() => setAlta(null)}
          onGuardado={(p) => {
            setCreado(p);
            onChange(p.id);
          }}
        />
      )}
    </>
  );
}
