import { EntradaConLista } from '@/components/EntradaConLista';
import { Campo } from '@/components/ui';
import { normalizarBusqueda, UNIDADES_MATERIAL } from '@/lib/formato';

const conMayuscula = (u: string) => (u.length > 2 ? u.charAt(0).toUpperCase() + u.slice(1) : u);

/** En qué se mide un material: se elige de la lista o se escribe (como en los ítems de un presupuesto). Vacía, son unidades. */
export function SelectorUnidad({ value, onChange }: { value: string; onChange: (unidad: string) => void }) {
  // "M3" y "barras" son las de la lista, como sea que se escriban.
  const igual = (u: string) => normalizarBusqueda(u.normalize('NFKC'));
  return (
    <Campo etiqueta="Unidad">
      <EntradaConLista
        value={conMayuscula(value || 'unidades')}
        onValueChange={(texto) => onChange(UNIDADES_MATERIAL.find((u) => igual(u) === igual(texto)) ?? (texto || 'unidades'))}
        opciones={UNIDADES_MATERIAL.map(conMayuscula)}
        maxLength={30}
      />
    </Campo>
  );
}
