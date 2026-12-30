import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ListChecks, Package } from 'lucide-react';
import { AlertaError, Aviso, Boton, EncabezadoPagina, Tarjeta } from '@/components/ui';
import { confirmar } from '@/lib/confirmar';
import type { ItemBiblioteca, ObservacionCatalogo } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { AumentarPrecios, BuscadorItems, ItemModal, ListaItems, NuevoItem } from './ItemsCatalogo';
import { BuscadorObservaciones, ListaObservaciones, NuevaObservacion, ObservacionModal } from './ObservacionesCatalogo';

type Pestana = 'items' | 'observaciones';

/** Ítems frecuentes de los presupuestos (plantillas) y el catálogo de observaciones, en dos pestañas. */
export function BibliotecaPage() {
  const [pestana, setPestana] = useState<Pestana>('items');
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  // Con algo de los ejemplos ya cargado, no se vuelven a ofrecer.
  const inicial = useQuery({ queryKey: ['presupuestos', 'biblioteca', 'inicial'], queryFn: () => pedir<{ cargada: boolean }>('/presupuestos/biblioteca/inicial') });
  const cargar = useMutation({
    meta: { exito: 'Ejemplos cargados.', error: 'No se pudieron cargar los ejemplos.' },
    mutationFn: () => pedir<{ items: number; observaciones: number }>('/presupuestos/biblioteca/cargar-inicial', 'POST'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['presupuestos'] }),
  });
  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Ítems frecuentes"
        tituloEnBarra
        migas={[{ texto: 'Presupuestos', a: '/presupuestos' }, { texto: 'Ítems frecuentes' }]}
        acciones={
          inicial.data?.cargada === false && (
            <Boton variante="terciario" cargando={cargar.isPending} onClick={async () => (await confirmar({ titulo: '¿Cargar ejemplos?', mensaje: 'Se agregan ítems y observaciones de ejemplo. Lo que ya cargaste no se toca.', accion: 'Cargar' })) && cargar.mutate()}>
              Cargar ejemplos
            </Boton>
          )
        }
      />
      <AlertaError error={cargar.error} />
      {cargar.data && (
        <Aviso tono="verde">
          Se agregaron {cargar.data.items} ítems y {cargar.data.observaciones} observaciones (lo que ya estaba no se tocó).
        </Aviso>
      )}
      <div role="tablist" aria-label="Ítems frecuentes" className="flex gap-1 overflow-x-auto border-b border-fk-borde [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            { id: 'items', texto: 'Ítems', icono: Package },
            { id: 'observaciones', texto: 'Observaciones', icono: ListChecks },
          ] as const
        ).map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm whitespace-nowrap ${
              pestana === p.id ? 'border-fk-fiordo font-semibold text-fk-fiordo' : 'border-transparent font-medium text-fk-gris-texto hover:text-fk-grafito'
            }`}
          >
            <p.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {p.texto}
          </button>
        ))}
      </div>
      {pestana === 'items' ? <Items /> : <Observaciones />}
    </div>
  );
}

function Items() {
  const [busqueda, setBusqueda] = useState('');
  const [editando, setEditando] = useState<ItemBiblioteca | 'nuevo' | null>(null);
  return (
    <Tarjeta
      titulo="Ítems"
      filtros={<BuscadorItems value={busqueda} onChange={setBusqueda} />}
      acciones={
        <div className="flex flex-wrap gap-2">
          <AumentarPrecios />
          <NuevoItem onClick={() => setEditando('nuevo')} />
        </div>
      }
    >
      <ListaItems onEditar={setEditando} onNuevo={() => setEditando('nuevo')} busqueda={busqueda} enColumnas />
      {editando && <ItemModal item={editando === 'nuevo' ? null : editando} onCerrar={() => setEditando(null)} />}
    </Tarjeta>
  );
}

function Observaciones() {
  const [busqueda, setBusqueda] = useState('');
  const [editando, setEditando] = useState<ObservacionCatalogo | 'nueva' | null>(null);
  return (
    <Tarjeta titulo="Observaciones" filtros={<BuscadorObservaciones value={busqueda} onChange={setBusqueda} />} acciones={<NuevaObservacion onClick={() => setEditando('nueva')} />}>
      <ListaObservaciones onEditar={setEditando} onNueva={() => setEditando('nueva')} busqueda={busqueda} />
      {editando && <ObservacionModal observacion={editando === 'nueva' ? null : editando} onCerrar={() => setEditando(null)} />}
    </Tarjeta>
  );
}
