import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AccionesModal, AlertaError, Boton, Campo, Entrada, Modal } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import type { Proveedor } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

/** Alta o edición de un proveedor. `nombreInicial`: lo que se venía buscando al crearlo desde un selector. */
export function ProveedorModal({
  proveedor,
  nombreInicial = '',
  onCerrar,
  onGuardado,
}: {
  proveedor: Proveedor | null;
  nombreInicial?: string;
  onCerrar: () => void;
  onGuardado?: (p: Proveedor) => void;
}) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    nombre: proveedor?.nombre ?? nombreInicial,
    cuit: proveedor?.cuit ?? '',
    contacto: proveedor?.contacto ?? '',
    telefono: proveedor?.telefono ?? '',
    email: proveedor?.email ?? '',
    notas: proveedor?.notas ?? '',
    activo: proveedor?.activo ?? true,
  });
  const cambiar = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const refrescar = () => {
    void queryClient.invalidateQueries({ queryKey: ['proveedores'] });
    onCerrar();
  };
  const guardar = useMutation({
    meta: { exito: proveedor ? 'Proveedor actualizado.' : 'Proveedor creado.', error: 'No se pudo guardar el proveedor.' },
    mutationFn: () => (proveedor ? pedir<Proveedor>(`/proveedores/${proveedor.id}`, 'PATCH', f) : pedir<Proveedor>('/proveedores', 'POST', f)),
    onSuccess: (p) => {
      onGuardado?.(p);
      refrescar();
    },
  });
  useCambiosSinGuardar(f, guardar);
  const eliminar = useMutation({ meta: { exito: 'Proveedor eliminado.', error: 'No se pudo eliminar el proveedor.' }, mutationFn: () => pedir(`/proveedores/${proveedor!.id}`, 'DELETE'), onSuccess: refrescar });
  return (
    <Modal abierto titulo={proveedor ? 'Editar proveedor' : 'Nuevo proveedor'} onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <Campo etiqueta="Nombre o razón social">
          <Entrada value={f.nombre} onChange={(e) => cambiar('nombre', e.target.value)} required maxLength={200} autoFocus />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="CUIT">
            <Entrada value={f.cuit} onChange={(e) => cambiar('cuit', e.target.value)} maxLength={13} inputMode="numeric" />
          </Campo>
          <Campo etiqueta="Contacto">
            <Entrada value={f.contacto} onChange={(e) => cambiar('contacto', e.target.value)} maxLength={120} />
          </Campo>
          <Campo etiqueta="Teléfono">
            <Entrada value={f.telefono} onChange={(e) => cambiar('telefono', e.target.value)} maxLength={60} />
          </Campo>
          <Campo etiqueta="Correo electrónico">
            <Entrada type="email" value={f.email} onChange={(e) => cambiar('email', e.target.value)} maxLength={120} />
          </Campo>
        </div>
        <Campo etiqueta="Notas">
          <Entrada value={f.notas} onChange={(e) => cambiar('notas', e.target.value)} maxLength={1000} />
        </Campo>
        {proveedor && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.activo} onChange={(e) => cambiar('activo', e.target.checked)} />
            Activo
          </label>
        )}
        <AlertaError error={guardar.error ?? eliminar.error} />
        <AccionesModal className="justify-between">
          {proveedor ? (
            <Boton variante="destructivo" onClick={async () => (await confirmar({ titulo: '¿Borrar el proveedor?', mensaje: 'Se borra y no se puede recuperar.', accion: 'Borrar', peligro: true })) && eliminar.mutate()} cargando={eliminar.isPending}>
              Borrar
            </Boton>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Boton variante="terciario" onClick={onCerrar}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardar.isPending}>
              Guardar
            </Boton>
          </div>
        </AccionesModal>
      </form>
    </Modal>
  );
}
