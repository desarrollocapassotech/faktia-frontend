import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { EditorTexto, TextoFormato } from '@/components/EditorTexto';
import { EsqueletoLista } from '@/components/Esqueletos';
import { AccionesModal, AlertaError, Boton, BotonCancelar, BotonIcono, Campo, Entrada, EntradaNumero, Modal, Selector, Vacio } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { hayParaFiltrar } from '@/lib/filtros';
import { dinero, normalizarBusqueda, textoEnLinea } from '@/lib/formato';
import type { ItemBiblioteca, Moneda } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

// Ítems frecuentes: se administran desde su página y, sin salir, desde un presupuesto, donde también se eligen.

const recortar = (t: string) => (t.length > 80 ? `${t.slice(0, 80).trimEnd()}…` : t);

/** Sin ítems no se muestra: el botón está en el medio de la lista vacía. */
export function NuevoItem({ onClick }: { onClick: () => void }) {
  const { data } = useItemsGuardados();
  if (data?.length === 0) return null;
  return (
    <Boton variante="terciario" onClick={onClick}>
      <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
      Nuevo ítem
    </Boton>
  );
}

/** Modal con los ítems frecuentes, para cambiarlos sin dejar el presupuesto que se está cargando. */
export function ItemsModal({ onCerrar }: { onCerrar: () => void }) {
  const [editando, setEditando] = useState<ItemBiblioteca | 'nuevo' | null>(null);
  const [busqueda, setBusqueda] = useState('');
  // De a un modal por vez: al guardar o cancelar, vuelve a la lista.
  if (editando) return <ItemModal item={editando === 'nuevo' ? null : editando} onCerrar={() => setEditando(null)} />;
  return (
    <Modal abierto titulo="Editar ítems frecuentes" onCerrar={onCerrar} ancho="grande">
      <div className="space-y-4">
        <BuscadorItems value={busqueda} onChange={setBusqueda} />
        <ListaItems onEditar={setEditando} onNuevo={() => setEditando('nuevo')} busqueda={busqueda} />
      </div>
      <AccionesModal>
        <NuevoItem onClick={() => setEditando('nuevo')} />
        <Boton onClick={onCerrar}>Listo</Boton>
      </AccionesModal>
    </Modal>
  );
}

/**
 * Buscar y elegir ítems frecuentes para sumarlos al presupuesto: se tocan los que van y "Agregar".
 * El lápiz de la tarjeta Ítems sigue siendo el lugar para crearlos o cambiarlos.
 */
export function ElegirItemsModal({ onAgregar, onCerrar }: { onAgregar: (items: ItemBiblioteca[]) => void; onCerrar: () => void }) {
  const { data, error } = useItemsGuardados();
  const [busqueda, setBusqueda] = useState('');
  const [elegidos, setElegidos] = useState<string[]>([]);
  const q = normalizarBusqueda(busqueda.trim());
  const visibles = (data ?? []).filter((i) => !q || normalizarBusqueda(textoEnLinea(i.descripcion)).includes(q));
  const alternar = (id: string) => setElegidos((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  // En el orden en que se tocaron.
  const agregar = () => onAgregar(elegidos.map((id) => data!.find((i) => i.id === id)!).filter(Boolean));
  return (
    <Modal abierto titulo="Ítems frecuentes" onCerrar={onCerrar} ancho="grande">
      {error ? (
        <AlertaError error={error} />
      ) : !data ? (
        <EsqueletoLista filas={4} />
      ) : data.length === 0 ? (
        <Vacio>Todavía no hay ítems frecuentes. Los que escribís en un presupuesto se guardan solos.</Vacio>
      ) : (
        <div className="space-y-3">
          <Entrada type="search" placeholder="Buscar" aria-label="Buscar un ítem frecuente" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {visibles.length === 0 && <Vacio>No hay ítems con ese texto.</Vacio>}
          {/* La lista baja sola: el buscador queda siempre a la vista. */}
          <ul className="grid max-h-[50dvh] gap-2 overflow-y-auto sm:max-h-[55vh]" aria-label="Ítems frecuentes para elegir">
            {visibles.map((i) => {
              const elegido = elegidos.includes(i.id);
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={elegido}
                    onClick={() => alternar(i.id)}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-fk border px-3 py-2.5 text-left transition-colors ${
                      elegido ? 'border-fk-fiordo bg-fk-niebla' : 'border-fk-borde hover:bg-fk-blanco-roto'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border ${elegido ? 'border-fk-fiordo bg-fk-fiordo text-fk-blanco' : 'border-fk-borde bg-fk-blanco'}`}
                      aria-hidden
                    >
                      {elegido && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-sm text-fk-grafito">{textoEnLinea(i.descripcion)}</span>
                    {i.importeUnitario && <span className="shrink-0 text-sm font-semibold text-fk-fiordo tabular-nums">{dinero(i.importeUnitario, i.moneda)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <AccionesModal>
        <BotonCancelar onClick={onCerrar} />
        <Boton disabled={elegidos.length === 0} onClick={agregar}>
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
          {elegidos.length > 1 ? `Agregar ${elegidos.length}` : 'Agregar'}
        </Boton>
      </AccionesModal>
    </Modal>
  );
}

function useItemsGuardados() {
  const { pedir } = useApi();
  return useQuery({ queryKey: ['presupuestos', 'biblioteca'], queryFn: () => pedir<ItemBiblioteca[]>('/presupuestos/biblioteca/items') });
}

/** Con pocos ítems no aparece. */
export function BuscadorItems({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useItemsGuardados();
  if (!value && !hayParaFiltrar(data?.length)) return null;
  return <Entrada type="search" placeholder="Buscar" aria-label="Buscar un ítem frecuente" value={value} onChange={(e) => onChange(e.target.value)} className="sm:max-w-sm" />;
}

export function ListaItems({ onEditar, onNuevo, busqueda, enColumnas }: { onEditar: (i: ItemBiblioteca) => void; onNuevo: () => void; busqueda: string; enColumnas?: boolean }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { data, error } = useItemsGuardados();
  const eliminar = useMutation({
    meta: { exito: 'Ítem quitado de los frecuentes.', error: 'No se pudo quitar el ítem.' },
    mutationFn: (id: string) => pedir(`/presupuestos/biblioteca/items/${id}`, 'DELETE'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['presupuestos', 'biblioteca'] }),
  });
  if (error) return <AlertaError error={error} />;
  if (!data) return <EsqueletoLista filas={4} />;
  if (data.length === 0) return <Vacio accion={<Boton onClick={onNuevo}>Nuevo ítem</Boton>}>Todavía no hay ítems. Los que uses en tus presupuestos se guardan solos.</Vacio>;
  const q = normalizarBusqueda(busqueda.trim());
  const visibles = q ? data.filter((i) => normalizarBusqueda(textoEnLinea(i.descripcion)).includes(q)) : data;
  return (
    <div className="space-y-4">
      {visibles.length === 0 && <Vacio>No hay ítems con ese texto.</Vacio>}
      <ul className={`grid gap-3 ${enColumnas ? 'lg:grid-cols-2' : ''}`}>
        {visibles.map((i) => (
          <li key={i.id} className="flex gap-3 rounded-fk border border-fk-borde p-4">
            <div className="min-w-0 flex-1">
              <TextoFormato html={i.descripcion} />
              {i.importeUnitario && <p className="mt-2 text-sm font-semibold text-fk-fiordo tabular-nums">{dinero(i.importeUnitario, i.moneda)}</p>}
            </div>
            <div className="flex gap-1">
              <BotonIcono etiqueta="Editar" icono={Pencil} onClick={() => onEditar(i)} />
              <BotonIcono etiqueta="Quitar" icono={Trash2} peligro onClick={async () => (await confirmar({ titulo: '¿Quitar de los ítems frecuentes?', mensaje: `"${recortar(textoEnLinea(i.descripcion))}" deja de estar en los ítems frecuentes. Los presupuestos que ya lo usan no cambian.`, accion: 'Quitar', peligro: true })) && eliminar.mutate(i.id)} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ItemModal({ item, onCerrar }: { item: ItemBiblioteca | null; onCerrar: () => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [descripcion, setDescripcion] = useState(item?.descripcion ?? '');
  const [importeUnitario, setImporteUnitario] = useState(item?.importeUnitario ?? '');
  const [moneda, setMoneda] = useState<Moneda>(item?.moneda ?? 'ARS');
  const guardar = useMutation({
    meta: { exito: item ? 'Ítem actualizado.' : 'Ítem agregado a los frecuentes.', error: 'No se pudo guardar el ítem.' },
    mutationFn: () => {
      const body = { descripcion, importeUnitario: importeUnitario === '' ? null : Number(importeUnitario).toFixed(2), moneda };
      return item ? pedir(`/presupuestos/biblioteca/items/${item.id}`, 'PUT', body) : pedir('/presupuestos/biblioteca/items', 'POST', body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presupuestos', 'biblioteca'] });
      onCerrar();
    },
  });
  useCambiosSinGuardar([descripcion, importeUnitario, moneda], guardar);
  return (
    <Modal abierto titulo={item ? 'Editar ítem' : 'Nuevo ítem'} onCerrar={onCerrar} ancho="grande">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <div className="space-y-2">
          <span className="fk-rotulo-obligatorio text-[13px] font-semibold text-fk-grafito">Descripción</span>
          <EditorTexto required etiqueta="Descripción" value={descripcion} onChange={setDescripcion} minAlto="min-h-28" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Importe unitario">
            <EntradaNumero value={importeUnitario} onValueChange={setImporteUnitario} sinNegativos />
          </Campo>
          <Campo etiqueta="Moneda">
            <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)}>
              <option value="ARS">Pesos</option>
              <option value="USD">Dólares</option>
            </Selector>
          </Campo>
        </div>
        <AlertaError error={guardar.error} />
        <AccionesModal>
          <BotonCancelar onClick={onCerrar} />
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}
