import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { HandCoins, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { EsqueletoPagina, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import {
  AccionesModal,
  AlertaError,
  Boton,
  BotonCancelar,
  BotonIcono,
  Campo,
  ContenedorTabla,
  EncabezadoPagina,
  Entrada,
  EntradaNumero,
  Etiqueta,
  EtiquetaEstado,
  Modal,
  Selector,
  Tarjeta,
  Vacio,
} from '@/components/ui';
import { SIN_AVISO, useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { hayParaFiltrar } from '@/lib/filtros';
import { cuit, dinero, ESTADOS_COMPRA, fecha, hoy, normalizarBusqueda, VENCIDO } from '@/lib/formato';
import type { CuentaProveedor, Moneda, MovimientoProveedor } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { Indicador } from './CuentaCorrientePage';

type TipoMovimiento = MovimientoProveedor['tipo'];
const MIGA = { texto: 'Cuenta corriente', a: '/cuenta-corriente?ver=proveedores' };

/** Busca por lo que se lee en la fila: concepto, número, observaciones, fecha e importe. */
function coincide(m: MovimientoProveedor, buscado: string): boolean {
  const textos = [m.concepto, m.numero, m.observaciones, fecha(m.fecha), dinero(m.importe, m.moneda), String(Number(m.importe))];
  return normalizarBusqueda(textos.filter(Boolean).join(' ')).includes(buscado);
}

/** La cuenta de un proveedor: lo que se le debe, las compras y los pagos. */
export function CuentaProveedorPage() {
  const { proveedorId = '' } = useParams();
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [busqueda, setBusqueda] = useState('');
  // `?pago=1` (desde Inicio → Registrar pago) abre directo el modal del pago.
  const [params, setParams] = useSearchParams();
  const [modal, setModalEstado] = useState<{ tipo: TipoMovimiento; movimiento?: MovimientoProveedor } | null>(params.get('pago') ? { tipo: 'PAGO' } : null);
  const setModal = (m: typeof modal) => {
    setModalEstado(m);
    if (!m && params.get('pago')) setParams({}, { replace: true, state: SIN_AVISO });
  };
  const { data, error } = useQuery({
    queryKey: ['cuenta-corriente', 'proveedor', proveedorId],
    queryFn: () => pedir<CuentaProveedor>(`/cuenta-corriente/proveedores/${encodeURIComponent(proveedorId)}`),
  });
  const eliminar = useMutation({
    meta: { exito: 'Movimiento eliminado.', error: 'No se pudo eliminar el movimiento.' },
    mutationFn: (id: string) => pedir(`/cuenta-corriente/proveedores/movimientos/${id}`, 'DELETE'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cuenta-corriente'] }),
  });

  if (error) return <AlertaError error={error} />;
  if (!data)
    return (
      <EsqueletoPagina migas={[MIGA]} indicadores={2}>
        <EsqueletoTarjeta>
          <EsqueletoTabla columnas={5} numericas={[3, 4]} />
        </EsqueletoTarjeta>
      </EsqueletoPagina>
    );
  const { proveedor, movimientos } = data;
  const saldos: CuentaProveedor['saldos'] = data.saldos.length ? data.saldos : [{ moneda: 'ARS', saldo: '0' }];
  const conBusqueda = hayParaFiltrar(movimientos.length);
  const buscado = conBusqueda ? normalizarBusqueda(busqueda.trim()) : '';
  const visibles = buscado ? movimientos.filter((m) => coincide(m, buscado)) : movimientos;

  async function borrar(m: MovimientoProveedor) {
    const ok = await confirmar({
      titulo: m.tipo === 'COMPRA' ? '¿Eliminar la compra?' : '¿Eliminar el pago?',
      mensaje: `${m.concepto} por ${dinero(m.importe, m.moneda)}. Se borra de la cuenta y no se puede recuperar.`,
      accion: 'Eliminar',
      peligro: true,
    });
    if (ok) eliminar.mutate(m.id);
  }

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo={proveedor.nombre} tituloEnBarra migas={[MIGA, { texto: proveedor.nombre }]} junto={!proveedor.activo && <Etiqueta>Inactivo</Etiqueta>} />

      <div className="grid gap-4 sm:auto-cols-fr sm:grid-flow-col">
        {saldos.map((s) => {
          const n = Number(s.saldo);
          return (
            <Indicador
              key={s.moneda}
              titulo={`Saldo en ${s.moneda === 'ARS' ? 'pesos' : 'dólares'}`}
              valor={dinero(Math.abs(n), s.moneda)}
              ayuda={n > 0 ? 'Lo que le debés.' : n < 0 ? 'A tu favor: pagaste de más.' : 'Sin deuda.'}
            />
          );
        })}
        <section className="rounded-fk border border-fk-borde bg-fk-blanco px-5 py-4 text-sm">
          <h2 className="fk-etiqueta">Proveedor</h2>
          <p className="mt-2 tabular-nums">{proveedor.cuit ? `CUIT ${cuit(proveedor.cuit)}` : 'Sin CUIT'}</p>
          <p className="mt-1 text-fk-gris-texto">
            {proveedor.telefono && <>{proveedor.telefono} · </>}
            <Link to={`/proveedores/${proveedor.id}/editar`} className="font-medium text-fk-fiordo underline underline-offset-2">
              Ver ficha
            </Link>
          </p>
        </section>
      </div>

      <Tarjeta
        titulo="Movimientos"
        filtros={
          conBusqueda && (
            <Entrada type="search" placeholder="Buscar" aria-label="Buscar por concepto, número, fecha o importe" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="sm:max-w-sm" />
          )
        }
        acciones={
          movimientos.length > 0 && (
            <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:grow">
              <Boton variante="terciario" onClick={() => setModal({ tipo: 'COMPRA' })}>
                <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
                Cargar compra
              </Boton>
              <Boton onClick={() => setModal({ tipo: 'PAGO' })}>
                <HandCoins className="h-4 w-4" strokeWidth={2} aria-hidden />
                Registrar pago
              </Boton>
            </div>
          )
        }
      >
        {movimientos.length === 0 ? (
          <Vacio accion={<Boton onClick={() => setModal({ tipo: 'COMPRA' })}>Cargar compra</Boton>}>Todavía no hay movimientos. Cargá lo que le compraste o lo que ya le debías.</Vacio>
        ) : visibles.length === 0 ? (
          <Vacio>No hay movimientos con esa búsqueda.</Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th data-movil="meta">Fecha</th>
                  <th data-movil="titulo">Concepto</th>
                  <th data-movil="detalle" data-etiqueta-movil="Vence">
                    Vencimiento
                  </th>
                  {/* En la tarjeta, Compra o Pago (el que tiene importe) es el monto: el otro queda vacío y no se ve. */}
                  <th className="fk-num" data-movil="monto">
                    Compra
                  </th>
                  <th className="fk-num" data-movil="monto">
                    Pago
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Saldo
                  </th>
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((m) => (
                  <FilaMovimiento
                    key={m.id}
                    m={m}
                    borrando={eliminar.isPending && eliminar.variables === m.id}
                    onEditar={() => setModal({ tipo: m.tipo, movimiento: m })}
                    onBorrar={() => void borrar(m)}
                  />
                ))}
              </tbody>
            </table>
          </ContenedorTabla>
        )}
      </Tarjeta>

      {modal && <MovimientoModal proveedorId={proveedor.id} saldos={saldos} {...modal} onCerrar={() => setModal(null)} />}
    </div>
  );
}

function FilaMovimiento({ m, borrando, onEditar, onBorrar }: { m: MovimientoProveedor; borrando: boolean; onEditar: () => void; onBorrar: () => void }) {
  const compra = m.tipo === 'COMPRA';
  const pendiente = Number(m.pendiente);
  const nombre = compra ? 'compra' : 'pago';
  return (
    <tr>
      <td className="whitespace-nowrap tabular-nums">{fecha(m.fecha)}</td>
      <td>
        <span className="font-medium">{m.concepto}</span>
        {m.numero && <span className="ml-1.5 tabular-nums">{m.numero}</span>}
        {m.observaciones && <span className="block text-xs text-fk-gris-texto">{m.observaciones}</span>}
        {m.desdeCaja && <span className="block text-xs text-fk-gris-texto">Cargado en la caja</span>}
      </td>
      <td className="whitespace-nowrap tabular-nums">{compra ? fecha(m.fechaVencimiento) : ''}</td>
      <td className="fk-num whitespace-nowrap">{compra ? dinero(m.importe, m.moneda) : ''}</td>
      <td className="fk-num whitespace-nowrap">{compra ? '' : dinero(m.importe, m.moneda)}</td>
      <td className={`fk-num font-medium whitespace-nowrap ${Number(m.saldo) < 0 ? 'text-fk-ok-texto' : ''}`}>{dinero(m.saldo, m.moneda)}</td>
      <td className="whitespace-nowrap">
        {compra && (
          <>
            <EtiquetaEstado estado={m.vencido ? VENCIDO : pendiente === 0 ? ESTADOS_COMPRA.pagada : ESTADOS_COMPRA.pendiente} />
            {pendiente > 0 && pendiente < Number(m.importe) && <span className="mt-1 block text-xs text-fk-gris-texto">Faltan {dinero(m.pendiente, m.moneda)}</span>}
          </>
        )}
      </td>
      <td className="py-1">
        {/* Un pago de la caja se cambia desde la caja: acá quedaría distinto de lo que dice la caja. */}
        {!m.desdeCaja && (
          <div className="flex justify-end gap-1">
            <BotonIcono etiqueta={`Editar ${nombre}`} icono={Pencil} onClick={onEditar} />
            <BotonIcono etiqueta={`Eliminar ${nombre}`} icono={Trash2} peligro cargando={borrando} onClick={onBorrar} />
          </div>
        )}
      </td>
    </tr>
  );
}

/** Alta o edición de una compra o de un pago. Los pagos cubren solos las compras más viejas. */
function MovimientoModal({
  proveedorId,
  tipo,
  movimiento,
  saldos,
  onCerrar,
}: {
  proveedorId: string;
  tipo: TipoMovimiento;
  movimiento?: MovimientoProveedor;
  saldos: CuentaProveedor['saldos'];
  onCerrar: () => void;
}) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const compra = tipo === 'COMPRA';
  // Al pagar, se propone la moneda en la que se le debe.
  const monedaInicial: Moneda = compra ? 'ARS' : (saldos.find((s) => Number(s.saldo) > 0)?.moneda ?? 'ARS');
  const [f, setF] = useState({
    concepto: movimiento?.concepto ?? (compra ? 'Compra' : 'Pago'),
    numero: movimiento?.numero ?? '',
    fecha: movimiento?.fecha ?? hoy(),
    fechaVencimiento: movimiento?.fechaVencimiento ?? '',
    moneda: movimiento?.moneda ?? monedaInicial,
    importe: movimiento ? String(Number(movimiento.importe)) : '',
    observaciones: movimiento?.observaciones ?? '',
  });
  const cambiar = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const guardar = useMutation({
    meta: { exito: compra ? 'Compra guardada.' : 'Pago guardado.', error: compra ? 'No se pudo guardar la compra.' : 'No se pudo guardar el pago.' },
    mutationFn: () => {
      const body = { ...f, tipo, importe: Number(f.importe).toFixed(2), fechaVencimiento: compra ? f.fechaVencimiento : null };
      return movimiento
        ? pedir(`/cuenta-corriente/proveedores/movimientos/${movimiento.id}`, 'PATCH', body)
        : pedir(`/cuenta-corriente/proveedores/${encodeURIComponent(proveedorId)}/movimientos`, 'POST', body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['cuenta-corriente'] });
      onCerrar();
    },
  });
  useCambiosSinGuardar(f, guardar);
  const debe = Number(saldos.find((s) => s.moneda === f.moneda)?.saldo ?? 0);
  const titulo = movimiento ? (compra ? 'Editar compra' : 'Editar pago') : compra ? 'Cargar compra' : 'Registrar pago';
  const anchoDato = compra ? 'sm:col-span-6 md:col-span-3' : 'sm:col-span-4';

  return (
    <Modal abierto titulo={titulo} onCerrar={() => !guardar.isPending && onCerrar()} ancho="grande">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-12">
          <Campo etiqueta="Importe" className={anchoDato} ayuda={!compra && !movimiento && debe > 0 ? `Le debés ${dinero(debe, f.moneda)}.` : undefined}>
            <EntradaNumero value={f.importe} onValueChange={(v) => cambiar('importe', v)} sinNegativos required mayorACero />
          </Campo>
          <Campo etiqueta="Moneda" className={anchoDato}>
            <Selector value={f.moneda} onChange={(e) => cambiar('moneda', e.target.value as Moneda)}>
              <option value="ARS">Pesos</option>
              <option value="USD">Dólares</option>
            </Selector>
          </Campo>
          <Campo etiqueta="Fecha" className={anchoDato}>
            <Entrada type="date" value={f.fecha} onChange={(e) => cambiar('fecha', e.target.value)} required />
          </Campo>
          {compra && (
            <Campo etiqueta="Vencimiento" className={anchoDato}>
              <Entrada type="date" value={f.fechaVencimiento} min={f.fecha} onChange={(e) => cambiar('fechaVencimiento', e.target.value)} />
            </Campo>
          )}
          <Campo etiqueta="Concepto" className="sm:col-span-6">
            <Entrada value={f.concepto} onChange={(e) => cambiar('concepto', e.target.value)} maxLength={120} required />
          </Campo>
          <Campo etiqueta="Número de comprobante" className="sm:col-span-6">
            <Entrada value={f.numero} onChange={(e) => cambiar('numero', e.target.value)} maxLength={40} />
          </Campo>
          <Campo etiqueta="Observaciones" className="sm:col-span-12">
            <Entrada value={f.observaciones} onChange={(e) => cambiar('observaciones', e.target.value)} maxLength={500} />
          </Campo>
        </div>
        <AlertaError error={guardar.error} />
        <AccionesModal>
          <BotonCancelar onClick={onCerrar} disabled={guardar.isPending} />
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}
