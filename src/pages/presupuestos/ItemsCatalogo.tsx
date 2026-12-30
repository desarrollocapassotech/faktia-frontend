import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import { EditorTexto, TextoFormato } from '@/components/EditorTexto';
import { EsqueletoLista } from '@/components/Esqueletos';
import { AccionesModal, AlertaError, Boton, BotonCancelar, BotonIcono, Campo, Entrada, EntradaNumero, Modal, Selector, SelectorBuscable, Vacio } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { hayParaFiltrar } from '@/lib/filtros';
import { dinero, normalizarBusqueda, textoEnLinea } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { ItemBiblioteca, Material, Moneda } from '@/lib/tipos';
import { toast } from '@/lib/toasts';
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
  const { tiene } = useEmpresa();
  const conMateriales = tiene('materiales');
  const [receta, setReceta] = useState<RenglonReceta[]>(() => (item?.receta ?? []).map((r) => ({ clave: crypto.randomUUID(), ...r })));
  const guardar = useMutation({
    meta: { exito: item ? 'Ítem actualizado.' : 'Ítem agregado a los frecuentes.', error: 'No se pudo guardar el ítem.' },
    mutationFn: () => {
      const body = {
        descripcion,
        importeUnitario: importeUnitario === '' ? null : Number(importeUnitario).toFixed(2),
        moneda,
        ...(conMateriales ? { receta: receta.filter((r) => r.materialId).map((r) => ({ materialId: r.materialId, cantidad: String(Number(r.cantidad) || 1) })) } : {}),
      };
      return item ? pedir(`/presupuestos/biblioteca/items/${item.id}`, 'PUT', body) : pedir('/presupuestos/biblioteca/items', 'POST', body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presupuestos', 'biblioteca'] });
      onCerrar();
    },
  });
  useCambiosSinGuardar([descripcion, importeUnitario, moneda, receta], guardar);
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
        {conMateriales && <EditorReceta receta={receta} onCambiar={setReceta} />}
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

/** Botón para subir (o bajar) los precios de todos los ítems frecuentes. Sin ítems con precio, no aparece. */
export function AumentarPrecios() {
  const { data } = useItemsGuardados();
  const [abierto, setAbierto] = useState(false);
  const conPrecio = (data ?? []).filter((i) => i.importeUnitario);
  if (!conPrecio.length) return null;
  return (
    <>
      <Boton variante="terciario" onClick={() => setAbierto(true)}>
        <TrendingUp className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        Actualizar precios
      </Boton>
      {abierto && <AumentarPreciosModal items={conPrecio} onCerrar={() => setAbierto(false)} />}
    </>
  );
}

/** Redondeo igual al del backend: un precio sin centavos queda sin centavos. */
function precioAumentado(importe: string, porcentaje: number) {
  const actual = Number(importe);
  const nuevo = (actual * (100 + porcentaje)) / 100;
  return Number.isInteger(actual) ? Math.round(nuevo) : Math.round(nuevo * 100) / 100;
}

function AumentarPreciosModal({ items, onCerrar }: { items: ItemBiblioteca[]; onCerrar: () => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [porcentaje, setPorcentaje] = useState('');
  const monedas = [...new Set(items.map((i) => i.moneda))];
  const [moneda, setMoneda] = useState<Moneda | ''>(monedas.length > 1 ? 'ARS' : '');
  const alcanzados = items.filter((i) => !moneda || i.moneda === moneda);
  const pct = Number(porcentaje) || 0;
  const ejemplo = alcanzados[0];
  const aumentar = useMutation({
    meta: { error: 'No se pudieron actualizar los precios.' },
    mutationFn: () => pedir<{ actualizados: number }>('/presupuestos/biblioteca/items/aumentar', 'POST', { porcentaje: String(pct), ...(moneda ? { moneda } : {}) }),
    // Espera la lista nueva: si no, un ítem abierto enseguida tendría el precio viejo y al guardarlo lo pisaría.
    onSuccess: async (r) => {
      await queryClient.invalidateQueries({ queryKey: ['presupuestos', 'biblioteca'] });
      toast.exito(r.actualizados === 1 ? 'Se actualizó 1 precio.' : `Se actualizaron ${r.actualizados} precios.`);
      onCerrar();
    },
  });
  useCambiosSinGuardar([porcentaje], aumentar);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    const sube = pct > 0;
    const ok = await confirmar({
      titulo: '¿Actualizar los precios?',
      mensaje: `${alcanzados.length === 1 ? 'El ítem' : `Los ${alcanzados.length} ítems`} con precio${moneda && monedas.length > 1 ? ` en ${moneda === 'USD' ? 'dólares' : 'pesos'}` : ''} ${sube ? 'suben' : 'bajan'} ${String(Math.abs(pct)).replace('.', ',')}%. Los presupuestos ya hechos no cambian.`,
      accion: 'Actualizar',
    });
    if (ok) aumentar.mutate();
  }
  return (
    <Modal abierto titulo="Actualizar precios" onCerrar={onCerrar}>
      <form className="space-y-4" onSubmit={(e) => void enviar(e)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Porcentaje" ayuda="Para bajar, poné el signo menos: -5.">
            <EntradaNumero value={porcentaje} onValueChange={setPorcentaje} maxDecimales={2} required />
          </Campo>
          {monedas.length > 1 && (
            <Campo etiqueta="Moneda">
              <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)}>
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Selector>
            </Campo>
          )}
        </div>
        {ejemplo && pct !== 0 && pct > -100 && (
          <p className="text-sm text-fk-gris-texto">
            Por ejemplo, {recortar(textoEnLinea(ejemplo.descripcion)).replace(/[.:;,\s]+$/, '')}: {dinero(ejemplo.importeUnitario!, ejemplo.moneda)} pasa a {dinero(precioAumentado(ejemplo.importeUnitario!, pct), ejemplo.moneda)}.
          </p>
        )}
        <AlertaError error={aumentar.error} />
        <AccionesModal>
          <BotonCancelar onClick={onCerrar} />
          <Boton type="submit" cargando={aumentar.isPending}>
            Actualizar {alcanzados.length === 1 ? '1 precio' : `${alcanzados.length} precios`}
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}

interface RenglonReceta {
  clave: string;
  materialId: string;
  cantidad: string;
}

/** Materiales que lleva cada unidad del ítem: con ellos, el listado de materiales de un presupuesto se arma solo. */
function EditorReceta({ receta, onCambiar }: { receta: RenglonReceta[]; onCambiar: (r: RenglonReceta[]) => void }) {
  const { pedir } = useApi();
  const materiales = useQuery({ queryKey: ['materiales', ''], queryFn: () => pedir<Material[]>('/materiales') });
  const porId = new Map((materiales.data ?? []).map((m) => [m.id, m]));
  const cambiar = (clave: string, cambio: Partial<RenglonReceta>) => onCambiar(receta.map((r) => (r.clave === clave ? { ...r, ...cambio } : r)));
  const usados = new Set(receta.map((r) => r.materialId));
  if (materiales.data?.length === 0) return null;
  return (
    <fieldset className="space-y-3" aria-label="Materiales que lleva">
      <legend className="text-[13px] font-semibold text-fk-grafito">Materiales que lleva</legend>
      <p className="text-sm text-fk-gris-texto">Lo que usás por cada uno. Así, el listado de materiales de un presupuesto se arma solo.</p>
      {receta.map((r, i) => (
        <div key={r.clave} data-fila={i + 1} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-end gap-2">
          <Campo etiqueta="Material">
            <SelectorBuscable
              value={r.materialId}
              onChange={(v) => cambiar(r.clave, { materialId: v })}
              placeholder="Elegí un material"
              aria-label={`Material ${i + 1}`}
              opciones={(materiales.data ?? []).filter((m) => m.activo && (m.id === r.materialId || !usados.has(m.id))).map((m) => ({ value: m.id, label: m.nombre }))}
            />
          </Campo>
          <Campo etiqueta={porId.get(r.materialId)?.unidad ? `Cantidad (${porId.get(r.materialId)!.unidad})` : 'Cantidad'}>
            <EntradaNumero aria-label={`Cantidad del material ${i + 1}`} value={r.cantidad} onValueChange={(v) => cambiar(r.clave, { cantidad: v })} maxDecimales={3} sinNegativos mayorACero />
          </Campo>
          <BotonIcono etiqueta={`Quitar el material ${i + 1}`} icono={Trash2} peligro onClick={() => onCambiar(receta.filter((x) => x.clave !== r.clave))} />
        </div>
      ))}
      <Boton variante="terciario" type="button" onClick={() => onCambiar([...receta, { clave: crypto.randomUUID(), materialId: '', cantidad: '1' }])}>
        <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
        Agregar material
      </Boton>
    </fieldset>
  );
}
