import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { EditorTexto, TextoFormato } from '@/components/EditorTexto';
import { EsqueletoLista } from '@/components/Esqueletos';
import { AccionesModal, AlertaError, Boton, BotonIcono, Campo, Entrada, EntradaNumero, Modal, Selector, Vacio } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { hayParaFiltrar } from '@/lib/filtros';
import { dinero, normalizarBusqueda, textoEnLinea } from '@/lib/formato';
import type { ItemBiblioteca, Moneda } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

// Ítems guardados: se administran desde la Biblioteca y, sin salir, desde un presupuesto.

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

/** Modal con los ítems guardados, para cambiarlos sin dejar el presupuesto que se está cargando. */
export function ItemsModal({ onCerrar }: { onCerrar: () => void }) {
  const [editando, setEditando] = useState<ItemBiblioteca | 'nuevo' | null>(null);
  const [busqueda, setBusqueda] = useState('');
  // De a un modal por vez: al guardar o cancelar, vuelve a la lista.
  if (editando) return <ItemModal item={editando === 'nuevo' ? null : editando} onCerrar={() => setEditando(null)} />;
  return (
    <Modal abierto titulo="Ítems guardados" onCerrar={onCerrar} ancho="grande">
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

function useItemsGuardados() {
  const { pedir } = useApi();
  return useQuery({ queryKey: ['presupuestos', 'biblioteca'], queryFn: () => pedir<ItemBiblioteca[]>('/presupuestos/biblioteca/items') });
}

/** Con pocos ítems no aparece. */
export function BuscadorItems({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useItemsGuardados();
  if (!value && !hayParaFiltrar(data?.length)) return null;
  return <Entrada type="search" placeholder="Buscar" aria-label="Buscar un ítem guardado" value={value} onChange={(e) => onChange(e.target.value)} className="sm:max-w-sm" />;
}

export function ListaItems({ onEditar, onNuevo, busqueda, enColumnas }: { onEditar: (i: ItemBiblioteca) => void; onNuevo: () => void; busqueda: string; enColumnas?: boolean }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { data, error } = useItemsGuardados();
  const eliminar = useMutation({
    meta: { exito: 'Ítem eliminado de la biblioteca.', error: 'No se pudo eliminar el ítem.' },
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
              <BotonIcono etiqueta="Quitar" icono={Trash2} peligro onClick={async () => (await confirmar({ titulo: '¿Quitar de la biblioteca?', mensaje: `"${recortar(textoEnLinea(i.descripcion))}" deja de estar en la biblioteca. Los presupuestos que ya lo usan no cambian.`, accion: 'Quitar', peligro: true })) && eliminar.mutate(i.id)} />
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
    meta: { exito: item ? 'Ítem actualizado.' : 'Ítem agregado a la biblioteca.', error: 'No se pudo guardar el ítem.' },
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
          <Boton variante="terciario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}
