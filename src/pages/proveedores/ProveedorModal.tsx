import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AccionesModal, AlertaError, Boton, BotonCancelar, Campo, Entrada, Modal } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { useEmpresa } from '@/lib/modulos';
import { cuitCompleto, useBuscarPadron } from '@/lib/padron';
import type { Proveedor } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

/**
 * Alta de un proveedor en un modal, para crearlo desde un selector sin salir de la pantalla. En su sección
 * se carga y se edita en su propia página (ProveedorPage). `nombreInicial`: lo que se venía buscando.
 */
export function ProveedorModal({ nombreInicial, onCerrar, onGuardado }: { nombreInicial?: string; onCerrar: () => void; onGuardado: (p: Proveedor) => void }) {
  return (
    <Modal abierto titulo="Nuevo proveedor" onCerrar={onCerrar} ancho="grande">
      <FormularioProveedor
        nombreInicial={nombreInicial}
        onCancelar={onCerrar}
        onGuardado={(p) => {
          onGuardado(p);
          onCerrar();
        }}
      />
    </Modal>
  );
}

/** El formulario de alta o edición (lo usan el modal y la página de proveedor). */
export function FormularioProveedor({
  proveedor,
  nombreInicial = '',
  onCancelar,
  onGuardado,
  onEliminado,
}: {
  proveedor?: Proveedor;
  nombreInicial?: string;
  onCancelar: () => void;
  onGuardado: (p: Proveedor) => void;
  onEliminado?: () => void;
}) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  // El mostrador no consulta el padrón de ARCA: carga los datos a mano.
  const sinPadron = useEmpresa().esEmpleado;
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
  const padron = useBuscarPadron((d) => setF((x) => ({ ...x, nombre: d.razonSocial || x.nombre })));
  const refrescar = () => void queryClient.invalidateQueries({ queryKey: ['proveedores'] });
  const guardar = useMutation({
    meta: { exito: proveedor ? 'Proveedor actualizado.' : 'Proveedor creado.', error: 'No se pudo guardar el proveedor.' },
    mutationFn: () => (proveedor ? pedir<Proveedor>(`/proveedores/${proveedor.id}`, 'PATCH', f) : pedir<Proveedor>('/proveedores', 'POST', f)),
    onSuccess: (p) => {
      refrescar();
      onGuardado(p);
    },
  });
  useCambiosSinGuardar(f, guardar);
  const eliminar = useMutation({
    meta: { exito: 'Proveedor eliminado.', error: 'No se pudo eliminar el proveedor.' },
    mutationFn: () => pedir(`/proveedores/${proveedor!.id}`, 'DELETE'),
    onSuccess: () => {
      refrescar();
      onEliminado?.();
    },
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        guardar.mutate();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <Campo etiqueta="CUIT" className="sm:col-span-3">
          <div className="flex gap-2">
            <Entrada
              value={f.cuit}
              onChange={(e) => {
                cambiar('cuit', e.target.value);
                if (padron.isError) padron.reset();
              }}
              maxLength={13}
              inputMode="numeric"
              autoFocus={!proveedor}
            />
            {!sinPadron && (
              <Boton variante="terciario" cargando={padron.isPending} disabled={!cuitCompleto(f.cuit)} onClick={() => padron.mutate(f.cuit)} className="shrink-0">
                Buscar en padrón
              </Boton>
            )}
          </div>
        </Campo>
        <Campo etiqueta="Nombre o razón social" className="sm:col-span-3">
          <Entrada value={f.nombre} onChange={(e) => cambiar('nombre', e.target.value)} required maxLength={200} />
        </Campo>
        {padron.error != null && (
          <div className="sm:col-span-6">
            <AlertaError error={padron.error} />
          </div>
        )}
        <Campo etiqueta="Contacto" className="sm:col-span-2">
          <Entrada value={f.contacto} onChange={(e) => cambiar('contacto', e.target.value)} maxLength={120} />
        </Campo>
        <Campo etiqueta="Teléfono" className="sm:col-span-2">
          <Entrada value={f.telefono} onChange={(e) => cambiar('telefono', e.target.value)} maxLength={60} />
        </Campo>
        <Campo etiqueta="Correo electrónico" className="sm:col-span-2">
          <Entrada type="email" value={f.email} onChange={(e) => cambiar('email', e.target.value)} maxLength={120} />
        </Campo>
        <Campo etiqueta="Notas" className="sm:col-span-6">
          <Entrada value={f.notas} onChange={(e) => cambiar('notas', e.target.value)} maxLength={1000} />
        </Campo>
      </div>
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
          <BotonCancelar onClick={onCancelar} />
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </div>
      </AccionesModal>
    </form>
  );
}
