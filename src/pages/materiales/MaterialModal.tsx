import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { AccionesModal, AlertaError, Boton, BotonCancelar, Campo, Entrada, EntradaNumero, Modal, Selector } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { subirFoto } from '@/lib/fotos';
import { confirmar } from '@/lib/confirmar';
import type { Material, Moneda } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { SelectorProveedor } from '../proveedores/SelectorProveedor';
import { FotoDesdeUrl } from './FotoDesdeUrl';
import { FotoMaterial } from './FotoMaterial';
import { SelectorUnidad } from './SelectorUnidad';

/** Alta o edición de un material del catálogo. `nombreInicial`: lo que se venía buscando al crearlo desde un listado. */
export function MaterialModal({
  material,
  nombreInicial = '',
  onCerrar,
  onGuardado,
}: {
  material: Material | null;
  nombreInicial?: string;
  onCerrar: () => void;
  onGuardado?: (m: Material) => void;
}) {
  const { pedir, subir } = useApi();
  const queryClient = useQueryClient();
  // La foto se sube sola al elegirla; en un alta queda pendiente hasta guardar el material.
  const [fotoActualizada, setFotoActualizada] = useState(material?.fotoActualizada ?? null);
  const [fotoPendiente, setFotoPendiente] = useState<File | null>(null);
  const [conUrl, setConUrl] = useState(false);
  const [f, setF] = useState({
    nombre: material?.nombre ?? nombreInicial,
    unidad: material?.unidad ?? 'unidades',
    categoria: material?.categoria ?? '',
    precioCosto: material?.precioCosto ?? '',
    monedaCosto: material?.monedaCosto ?? ('ARS' as Moneda),
    precioVenta: material?.precioVenta ?? '',
    monedaVenta: material?.monedaVenta ?? ('ARS' as Moneda),
    proveedorId: material?.proveedorId ?? '',
    activo: material?.activo ?? true,
  });
  const cambiar = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const guardar = useMutation({
    meta: { exito: material ? 'Material actualizado.' : 'Material creado.', error: 'No se pudo guardar el material.' },
    mutationFn: async () => {
      const body = {
        ...f,
        categoria: f.categoria.trim() || null,
        precioCosto: f.precioCosto ? Number(f.precioCosto).toFixed(2) : null,
        precioVenta: f.precioVenta ? Number(f.precioVenta).toFixed(2) : null,
        proveedorId: f.proveedorId || null,
      };
      const m = material ? await pedir<Material>(`/materiales/${material.id}`, 'PATCH', body) : await pedir<Material>('/materiales', 'POST', body);
      if (!fotoPendiente) return m;
      const r = await subirFoto(subir, m.id, fotoPendiente);
      return { ...m, fotoActualizada: r.fotoActualizada };
    },
    onSuccess: (m) => {
      onGuardado?.(m);
      void queryClient.invalidateQueries({ queryKey: ['materiales'] });
      onCerrar();
    },
  });
  useCambiosSinGuardar(f, guardar);
  const usarFotoUrl = useMutation({
    meta: { exito: material ? 'Foto guardada.' : undefined, error: 'No se pudo guardar la foto.' },
    mutationFn: async (foto: File) => {
      if (!material) return setFotoPendiente(foto);
      const r = await subirFoto(subir, material.id, foto);
      setFotoActualizada(r.fotoActualizada);
      void queryClient.invalidateQueries({ queryKey: ['materiales'] });
    },
    onSuccess: () => setConUrl(false),
  });
  const quitarFoto = useMutation({
    meta: { exito: 'Foto quitada.', error: 'No se pudo quitar la foto.' },
    mutationFn: () => pedir(`/materiales/${material!.id}/foto`, 'DELETE'),
    onSuccess: () => {
      setFotoActualizada(null);
      void queryClient.invalidateQueries({ queryKey: ['materiales'] });
    },
  });
  const eliminar = useMutation({
    meta: { exito: 'Material eliminado.', error: 'No se pudo eliminar el material.' },
    mutationFn: () => pedir(`/materiales/${material!.id}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['materiales'] });
      onCerrar();
    },
  });
  return (
    <Modal abierto titulo={material ? 'Editar material' : 'Nuevo material'} onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <div className="flex items-start gap-3">
          <div className="grid justify-items-center gap-1">
            <FotoMaterial
              material={material ? { ...material, fotoActualizada } : null}
              tamano="grande"
              pendiente={fotoPendiente}
              onPendiente={setFotoPendiente}
              onSubida={setFotoActualizada}
            />
            {(material ? fotoActualizada : fotoPendiente) && (
              <button
                type="button"
                className="text-xs font-medium text-fk-gris-texto hover:text-fk-error-texto disabled:opacity-50"
                disabled={quitarFoto.isPending}
                onClick={() => (material ? quitarFoto.mutate() : setFotoPendiente(null))}
              >
                Quitar
              </button>
            )}
          </div>
          <div className="grid min-w-0 flex-1 gap-1">
            <Campo etiqueta="Nombre">
              <Entrada value={f.nombre} onChange={(e) => cambiar('nombre', e.target.value)} required maxLength={200} autoFocus />
            </Campo>
            {!conUrl && (
              <button type="button" onClick={() => setConUrl(true)} className="inline-flex min-h-8 items-center gap-1.5 justify-self-start text-xs font-medium text-fk-gris-texto hover:text-fk-fiordo">
                <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
                Foto desde la web
              </button>
            )}
          </div>
        </div>
        {conUrl && <FotoDesdeUrl onUsar={(foto) => usarFotoUrl.mutate(foto)} usando={usarFotoUrl.isPending} onCerrar={() => setConUrl(false)} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectorUnidad value={f.unidad} onChange={(v) => cambiar('unidad', v)} />
          <Campo etiqueta="Categoría">
            <Entrada value={f.categoria} onChange={(e) => cambiar('categoria', e.target.value)} maxLength={60} placeholder="Perfiles, chapas…" />
          </Campo>
          <Campo etiqueta="Precio de costo">
            <div className="flex gap-2">
              <EntradaNumero value={f.precioCosto} onValueChange={(v) => cambiar('precioCosto', v)} sinNegativos />
              <Selector aria-label="Moneda del costo" value={f.monedaCosto} onChange={(e) => cambiar('monedaCosto', e.target.value as Moneda)} className="w-24">
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Selector>
            </div>
          </Campo>
          <Campo etiqueta="Precio de venta">
            <div className="flex gap-2">
              <EntradaNumero value={f.precioVenta} onValueChange={(v) => cambiar('precioVenta', v)} sinNegativos />
              <Selector aria-label="Moneda de la venta" value={f.monedaVenta} onChange={(e) => cambiar('monedaVenta', e.target.value as Moneda)} className="w-24">
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Selector>
            </div>
          </Campo>
          <Campo etiqueta="Proveedor habitual" className="sm:col-span-2">
            <SelectorProveedor value={f.proveedorId} onChange={(v) => cambiar('proveedorId', v)} actual={material?.proveedor} />
          </Campo>
        </div>
        {material && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.activo} onChange={(e) => cambiar('activo', e.target.checked)} />
            Activo
          </label>
        )}
        <AlertaError error={guardar.error ?? eliminar.error ?? quitarFoto.error ?? usarFotoUrl.error} />
        <AccionesModal className="justify-between">
          {material ? (
            <Boton variante="destructivo" onClick={async () => (await confirmar({ titulo: '¿Borrar el material?', mensaje: 'Sale del catálogo y no se puede recuperar. Los listados que ya lo usan no cambian.', accion: 'Borrar', peligro: true })) && eliminar.mutate()} cargando={eliminar.isPending}>
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              Borrar
            </Boton>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <BotonCancelar onClick={onCerrar} />
            <Boton type="submit" cargando={guardar.isPending}>
              Guardar
            </Boton>
          </div>
        </AccionesModal>
      </form>
    </Modal>
  );
}
