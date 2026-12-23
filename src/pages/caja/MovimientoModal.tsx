import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Landmark, Wallet } from 'lucide-react';
import { AccionesModal, AlertaError, Aviso, Boton, BotonCancelar, Campo, Entrada, EntradaNumero, Modal, SelectorBuscable } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { dinero, fecha } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import { useApi } from '@/lib/useApi';
import type { Proveedor } from '@/lib/tipos';
import { ProveedorModal } from '../proveedores/ProveedorModal';
import { ElegirUno, Grupo } from './ElegirUno';
import { CATEGORIAS, CATEGORIAS_EGRESO, CATEGORIAS_INGRESO, ICONO_MEDIO, MEDIOS, TURNOS, type Categoria, type Cheque, type Medio, type MovimientoCaja, type TipoMovimiento, type Turno } from './tipos';

type OrigenCheque = 'PROPIO' | 'CARTERA';

/**
 * Cargar o editar un renglón de la caja. Un cheque que entra queda en la cartera; uno que sale es propio
 * o se elige de la cartera (solo la oficina paga con cheques).
 */
export function MovimientoModal({
  tipo,
  movimiento,
  fechaDia,
  turno,
  onCerrar,
}: {
  tipo: TipoMovimiento;
  movimiento?: MovimientoCaja;
  /** Día que se está viendo (la oficina puede cargar días anteriores). */
  fechaDia: string;
  turno: Turno;
  onCerrar: () => void;
}) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { esEmpleado } = useEmpresa();
  const ingreso = tipo === 'INGRESO';
  const conChequeGuardado = Boolean(movimiento?.cheque);
  const [f, setF] = useState({
    categoria: movimiento?.categoria ?? ((ingreso ? 'MOSTRADOR' : 'GASTO') as Categoria),
    turno: movimiento?.turno ?? turno,
    medio: movimiento?.medio ?? ('EFECTIVO' as Medio),
    importe: movimiento ? String(Number(movimiento.importe)) : '',
    concepto: movimiento?.concepto ?? '',
    proveedorId: movimiento?.proveedor?.id ?? '',
    clienteId: movimiento?.cliente?.id ?? '',
    observaciones: movimiento?.observaciones ?? '',
    origenCheque: 'PROPIO' as OrigenCheque,
    chequeId: '',
    banco: '',
    numero: '',
    librador: '',
    cuitLibrador: '',
    fechaPago: '',
  });
  const cambiar = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const medio: Medio = f.medio;
  const pagoProveedor = f.categoria === 'PAGO_PROVEEDOR';
  const reparto = f.categoria === 'REPARTO';
  // Pagar con cheque es de la oficina; un movimiento ya guardado no cambia a cheque (se carga de nuevo).
  const mediosPosibles = (Object.keys(MEDIOS) as Medio[]).filter((m) => m !== 'CHEQUE' || (!movimiento && (ingreso || !esEmpleado)) || conChequeGuardado);
  const chequeNuevo = medio === 'CHEQUE' && !movimiento;
  const deCartera = chequeNuevo && !ingreso && f.origenCheque === 'CARTERA';

  const proveedores = useQuery({
    queryKey: ['caja', 'proveedores'],
    queryFn: () => pedir<Array<Pick<Proveedor, 'id' | 'nombre'>>>('/caja/proveedores'),
    enabled: !ingreso,
  });
  // A quién se le entregó un reparto: los clientes de la empresa.
  const clientes = useQuery({
    queryKey: ['caja', 'clientes'],
    queryFn: () => pedir<Array<{ id: string; nombre: string }>>('/caja/clientes'),
    enabled: reparto,
  });
  const [clienteCreado, setClienteCreado] = useState<{ id: string; nombre: string } | null>(null);
  const opcionesCliente = useMemo(() => {
    const lista = [...(clientes.data ?? [])];
    for (const c of [movimiento?.cliente, clienteCreado]) if (c && !lista.some((x) => x.id === c.id)) lista.push(c);
    return lista.map((c) => ({ value: c.id, label: c.nombre }));
  }, [clientes.data, movimiento?.cliente, clienteCreado]);
  // Alta con solo el nombre, sin salir del modal: la oficina completa sus datos después en Clientes.
  const altaCliente = useMutation({
    meta: { exito: 'Cliente creado.', error: 'No se pudo crear el cliente.' },
    mutationFn: (nombre: string) => pedir<{ id: string; nombre: string }>('/caja/clientes', 'POST', { nombre }),
    onSuccess: (c) => {
      setClienteCreado(c);
      cambiar('clienteId', c.id);
      void queryClient.invalidateQueries({ queryKey: ['caja', 'clientes'] });
    },
  });
  const cartera = useQuery({
    queryKey: ['caja', 'cheques', 'EN_CARTERA'],
    queryFn: () => pedir<Cheque[]>('/caja/cheques?estado=EN_CARTERA'),
    enabled: deCartera,
  });
  const [altaProveedor, setAltaProveedor] = useState<string | null>(null);
  const [proveedorCreado, setProveedorCreado] = useState<Pick<Proveedor, 'id' | 'nombre'> | null>(null);
  const opcionesProveedor = useMemo(() => {
    const lista = [...(proveedores.data ?? [])];
    for (const p of [movimiento?.proveedor, proveedorCreado]) if (p && !lista.some((x) => x.id === p.id)) lista.push(p);
    return lista.map((p) => ({ value: p.id, label: p.nombre }));
  }, [proveedores.data, movimiento?.proveedor, proveedorCreado]);
  const opcionesCartera = (cartera.data ?? []).map((c) => ({
    value: c.id,
    label: `${dinero(c.importe)} · ${c.banco} N° ${c.numero} · cobra el ${fecha(c.fechaPago)}${c.librador ? ` · ${c.librador}` : ''}`,
  }));

  function elegirDeCartera(id: string) {
    const c = cartera.data?.find((x) => x.id === id);
    setF((x) => ({
      ...x,
      chequeId: id,
      importe: c ? String(Number(c.importe)) : x.importe,
    }));
  }

  const guardar = useMutation({
    meta: {
      exito: movimiento ? 'Movimiento actualizado.' : ingreso ? 'Ingreso cargado.' : 'Egreso cargado.',
      error: 'No se pudo guardar el movimiento.',
    },
    mutationFn: () => {
      const body = {
        tipo,
        fecha: movimiento?.fecha ?? fechaDia,
        // El turno del mostrador lo pone el servidor según la hora.
        ...(esEmpleado ? {} : { turno: f.turno }),
        categoria: f.categoria,
        medio,
        importe: Number(f.importe).toFixed(2),
        concepto: f.concepto,
        proveedorId: pagoProveedor ? f.proveedorId : null,
        clienteId: reparto ? f.clienteId : null,
        observaciones: f.observaciones,
        ...(chequeNuevo && deCartera ? { chequeId: f.chequeId } : {}),
        ...(chequeNuevo && !deCartera
          ? {
              cheque: {
                banco: f.banco,
                numero: f.numero,
                librador: ingreso ? f.librador : null,
                cuitLibrador: ingreso ? f.cuitLibrador : null,
                fechaPago: f.fechaPago,
              },
            }
          : {}),
      };
      return movimiento ? pedir(`/caja/movimientos/${movimiento.id}`, 'PATCH', body) : pedir('/caja/movimientos', 'POST', body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['caja'] });
      onCerrar();
    },
  });
  useCambiosSinGuardar(f, guardar);

  const titulo = movimiento ? (ingreso ? 'Editar ingreso' : 'Editar egreso') : ingreso ? 'Cargar ingreso' : 'Cargar egreso';
  const categorias = (ingreso ? CATEGORIAS_INGRESO : CATEGORIAS_EGRESO).map((c) => ({ id: c, texto: CATEGORIAS[c].texto, icono: CATEGORIAS[c].icono }));

  return (
    <Modal abierto titulo={titulo} onCerrar={() => !guardar.isPending && onCerrar()} ancho="grande">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <Grupo etiqueta={ingreso ? 'De dónde entró' : 'Qué se pagó'}>
          <ElegirUno etiqueta={ingreso ? 'De dónde entró' : 'Qué se pagó'} opciones={categorias} llenar valor={f.categoria} onCambiar={(v) => cambiar('categoria', v)} />
        </Grupo>

        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-12">
          {reparto && (
            <Campo etiqueta="A quién se le entregó" className="sm:col-span-12">
              <SelectorBuscable
                value={f.clienteId}
                onChange={(v) => cambiar('clienteId', v)}
                opciones={opcionesCliente}
                placeholder="Elegí a quién"
                placeholderBusqueda="Buscar"
                aria-label="A quién se le entregó"
                required
                onCrear={(nombre) => nombre.trim() && altaCliente.mutate(nombre.trim())}
                textoCrear="Nuevo cliente"
              />
            </Campo>
          )}

          {pagoProveedor && (
            <Campo etiqueta="Proveedor" className="sm:col-span-12">
              <SelectorBuscable
                value={f.proveedorId}
                onChange={(v) => cambiar('proveedorId', v)}
                opciones={opcionesProveedor}
                placeholder="Elegí un proveedor"
                placeholderBusqueda="Buscar proveedor…"
                aria-label="Proveedor"
                required
                onCrear={setAltaProveedor}
                textoCrear="Nuevo proveedor"
              />
            </Campo>
          )}

          <Campo etiqueta="Importe" className={esEmpleado ? 'sm:col-span-12' : 'sm:col-span-6'}>
            <EntradaNumero
              className="text-lg font-semibold tabular-nums"
              placeholder="0,00"
              value={f.importe}
              onValueChange={(v) => cambiar('importe', v)}
              sinNegativos
              required
              mayorACero
              disabled={conChequeGuardado || deCartera}
              autoFocus={!movimiento}
            />
          </Campo>
          {!esEmpleado && (
            <Grupo etiqueta="Turno" className="sm:col-span-6">
              <ElegirUno etiqueta="Turno" opciones={TURNOS} llenar valor={f.turno} onCambiar={(v) => cambiar('turno', v)} />
            </Grupo>
          )}

          {!conChequeGuardado && (
            <Grupo etiqueta={ingreso ? 'Cómo pagó' : 'Cómo se pagó'} className="sm:col-span-12">
              <ElegirUno
                etiqueta={ingreso ? 'Cómo pagó' : 'Cómo se pagó'}
                opciones={mediosPosibles.map((m) => ({
                  id: m,
                  texto: MEDIOS[m],
                  icono: ICONO_MEDIO[m],
                }))}
                llenar
                valor={f.medio}
                onCambiar={(v) => cambiar('medio', v)}
              />
            </Grupo>
          )}

          <Campo etiqueta="Detalle" className="sm:col-span-12">
            <Entrada value={f.concepto} onChange={(e) => cambiar('concepto', e.target.value)} maxLength={160} placeholder={PISTA_DETALLE[f.categoria]} required />
          </Campo>
        </div>

        {conChequeGuardado && movimiento?.cheque && (
          <Aviso tono="azul">
            Con cheque {movimiento.cheque.banco} N° {movimiento.cheque.numero}, que se cobra el {fecha(movimiento.cheque.fechaPago)}. Para cambiar el cheque o el importe, borrá este movimiento y
            cargalo de nuevo.
          </Aviso>
        )}

        {chequeNuevo && (
          <fieldset className="space-y-4 rounded-fk border border-fk-borde p-4">
            <legend className="fk-etiqueta px-1">Cheque</legend>
            {!ingreso && (
              <ElegirUno
                llenar
                etiqueta="Qué cheque"
                opciones={[
                  {
                    id: 'PROPIO' as const,
                    texto: 'Cheque propio',
                    icono: Landmark,
                  },
                  {
                    id: 'CARTERA' as const,
                    texto: 'De la cartera',
                    icono: Wallet,
                  },
                ]}
                valor={f.origenCheque}
                onCambiar={(v) => setF((x) => ({ ...x, origenCheque: v, chequeId: '' }))}
              />
            )}
            {deCartera ? (
              cartera.data && cartera.data.length === 0 ? (
                <p className="text-sm text-fk-gris-texto">No hay cheques en la cartera.</p>
              ) : (
                <Campo etiqueta="Cheque de la cartera">
                  <SelectorBuscable
                    value={f.chequeId}
                    onChange={elegirDeCartera}
                    opciones={opcionesCartera}
                    placeholder="Elegí un cheque"
                    placeholderBusqueda="Buscar por banco, número o importe…"
                    aria-label="Cheque de la cartera"
                    required
                  />
                </Campo>
              )
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Banco">
                  <Entrada value={f.banco} onChange={(e) => cambiar('banco', e.target.value)} maxLength={80} required />
                </Campo>
                <Campo etiqueta="Número del cheque">
                  <Entrada value={f.numero} onChange={(e) => cambiar('numero', e.target.value)} maxLength={40} inputMode="numeric" required />
                </Campo>
                {ingreso && (
                  <>
                    <Campo etiqueta="Quién lo firmó">
                      <Entrada value={f.librador} onChange={(e) => cambiar('librador', e.target.value)} maxLength={120} />
                    </Campo>
                    <Campo etiqueta="CUIT de quien lo firmó">
                      <Entrada value={f.cuitLibrador} onChange={(e) => cambiar('cuitLibrador', e.target.value)} maxLength={13} inputMode="numeric" />
                    </Campo>
                  </>
                )}
                <Campo etiqueta="Fecha de pago" ayuda="Desde cuándo se puede cobrar.">
                  <Entrada type="date" value={f.fechaPago} onChange={(e) => cambiar('fechaPago', e.target.value)} required />
                </Campo>
              </div>
            )}
          </fieldset>
        )}

        {/* Con el detalle alcanza: las observaciones solo aparecen en movimientos viejos que las tienen. */}
        {movimiento?.observaciones && (
          <Campo etiqueta="Observaciones">
            <Entrada value={f.observaciones} onChange={(e) => cambiar('observaciones', e.target.value)} maxLength={500} />
          </Campo>
        )}

        <AlertaError error={guardar.error} />
        <AccionesModal>
          <BotonCancelar onClick={onCerrar} disabled={guardar.isPending} />
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </AccionesModal>
      </form>
      {altaProveedor !== null && (
        <ProveedorModal
          nombreInicial={altaProveedor}
          onCerrar={() => setAltaProveedor(null)}
          onGuardado={(p) => {
            setProveedorCreado(p);
            cambiar('proveedorId', p.id);
            void queryClient.invalidateQueries({
              queryKey: ['caja', 'proveedores'],
            });
          }}
        />
      )}
    </Modal>
  );
}

/** Ejemplos en el detalle, según de dónde entró o qué se pagó. */
const PISTA_DETALLE: Record<Categoria, string> = {
  MOSTRADOR: 'Ej.: pan y facturas',
  REPARTO: 'Ej.: pedido de la semana',
  OTRO: 'Ej.: de qué es',
  GASTO: 'Ej.: artículos de limpieza',
  PAGO_PROVEEDOR: 'Ej.: factura o qué se pagó',
};
