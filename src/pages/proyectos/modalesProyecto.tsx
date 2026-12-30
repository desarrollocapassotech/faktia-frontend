import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { AccionesModal, AlertaError, Aviso, Boton, BotonCancelar, Campo, Entrada, EntradaNumero, Modal, Selector } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { dinero, ESTADOS_PROYECTO, hoy, MODOS_IVA, MODOS_IVA_AYUDA } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { EstadoProyecto, ModoIvaProyecto, Moneda, ProyectoDetalle } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { EditorPlan } from './EditorPlan';
import { hitosParaEnviar, reescalar, sumaHitos, type HitoEditable } from './plan';

/** Después de cualquier cambio: el proyecto, el listado y todo lo que muestra saldos. */
function useAlGuardar(id: string, onCerrar: () => void) {
  const queryClient = useQueryClient();
  return (p?: ProyectoDetalle) => {
    if (p) queryClient.setQueryData(['proyecto', id], p);
    else void queryClient.invalidateQueries({ queryKey: ['proyecto', id] });
    void queryClient.invalidateQueries({ queryKey: ['proyectos'] });
    void queryClient.invalidateQueries({ queryKey: ['cuenta-corriente'] });
    onCerrar();
  };
}

function Pie({ onCerrar, cargando, texto, deshabilitado }: { onCerrar: () => void; cargando: boolean; texto: string; deshabilitado?: boolean }) {
  return (
    <AccionesModal>
      <BotonCancelar onClick={onCerrar} />
      <Boton type="submit" cargando={cargando} disabled={deshabilitado}>
        {texto}
      </Boton>
    </AccionesModal>
  );
}

/**
 * Entrega del cliente. Con recibo (lo normal) genera el recibo de cobro con el estado de la obra;
 * sin recibo sirve para cargar pagos viejos con su fecha original. Si paga en otra moneda, se usa el
 * tipo de cambio editado, el fijo de la obra o el dólar oficial. Si la empresa no tiene
 * recibos habilitados no se ofrece: el pago queda anotado solo.
 */
export function EntregaModal({
  proyecto,
  inicial,
  onCerrar,
  onRecibo,
}: {
  proyecto: ProyectoDetalle;
  /** Lo que ya dijo en el asistente del Inicio, para revisar. */
  inicial?: { importe: string; moneda: Moneda };
  onCerrar: () => void;
  onRecibo: (id: string) => void;
}) {
  const { pedir } = useApi();
  const alGuardar = useAlGuardar(proyecto.id, onCerrar);
  const [fecha, setFecha] = useState(hoy());
  const [moneda, setMoneda] = useState<Moneda>(inicial?.moneda ?? proyecto.moneda);
  const [importeEscrito, setImporte] = useState(inicial?.importe ?? '');
  /** Paga todo lo que falta: el importe sale del saldo de la obra, en la moneda en que paga. */
  const [esTotal, setEsTotal] = useState(false);
  const [tipoCambio, setTipoCambio] = useState('');
  const [medioPago, setMedioPago] = useState('Transferencia');
  const [observaciones, setObservaciones] = useState('');
  const tieneRecibos = useEmpresa().tiene('recibos');
  const [conRecibo, setConRecibo] = useState(tieneRecibos);
  const otraMoneda = moneda !== proyecto.moneda;
  const sugerido = useQuery({
    queryKey: ['cotizacion', proyecto.id],
    queryFn: () => pedir<{ tipoCambio: string; fuente: 'PROYECTO' | 'OFICIAL' | 'ARCA' }>(`/proyectos/cotizacion-dolar?proyectoId=${proyecto.id}`),
    enabled: otraMoneda,
    retry: false,
  });
  const tc = Number(tipoCambio || sugerido.data?.tipoCambio || 0);
  const saldo = Number(proyecto.saldos.saldo);
  const saldoEnMoneda = !otraMoneda ? saldo : tc > 0 ? (moneda === 'ARS' ? saldo * tc : saldo / tc) : null;
  const importe = !esTotal ? importeEscrito : saldoEnMoneda === null ? '' : saldoEnMoneda.toFixed(2);
  const equivalente = otraMoneda && tc > 0 && Number(importe) > 0 ? (moneda === 'ARS' ? Number(importe) / tc : Number(importe) * tc) : null;

  const guardar = useMutation({
    meta: { exito: 'Cobro anotado.', error: 'No se pudo anotar el cobro.' },
    mutationFn: () =>
      pedir<{ reciboId: string | null }>(`/proyectos/${proyecto.id}/entregas`, 'POST', {
        fecha,
        moneda,
        importe: Number(importe).toFixed(2),
        // El que se ve en pantalla: si la cotización cambió mientras tanto, el pago no cambia solo.
        ...(otraMoneda ? { tipoCambio: tipoCambio || sugerido.data?.tipoCambio } : {}),
        medioPago: medioPago.trim() || undefined,
        observaciones: observaciones.trim() || undefined,
        conRecibo,
        ...(tieneRecibos ? {} : { concepto: 'Entrega' }),
      }),
    onSuccess: (r) => {
      alGuardar();
      if (r.reciboId) onRecibo(r.reciboId);
    },
  });
  useCambiosSinGuardar([fecha, moneda, importe, tipoCambio, medioPago, observaciones, conRecibo], guardar);

  function enviar(e: FormEvent) {
    e.preventDefault();
    guardar.mutate();
  }

  return (
    <Modal abierto titulo={`Cobrar · ${proyecto.nombre}`} onCerrar={onCerrar}>
      <form onSubmit={enviar} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Fecha">
            <Entrada type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </Campo>
          <Campo etiqueta="Medio de pago">
            <Entrada value={medioPago} onChange={(e) => setMedioPago(e.target.value)} maxLength={100} list="medios-pago" />
            <datalist id="medios-pago">
              {['Transferencia', 'Efectivo', 'Cheque', 'Echeq', 'Depósito'].map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Campo>
          <Campo etiqueta="Moneda">
            <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)}>
              <option value="ARS">Pesos</option>
              <option value="USD">Dólares</option>
            </Selector>
          </Campo>
          <div className="grid content-start gap-2">
            <Campo etiqueta="Importe">
              <EntradaNumero
                value={importe}
                onValueChange={(v) => {
                  setImporte(v);
                  setEsTotal(false);
                }}
                sinNegativos
                required
                mayorACero
                autoFocus
              />
            </Campo>
            {saldo > 0 && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={esTotal}
                  onChange={(e) => {
                    setEsTotal(e.target.checked);
                    setImporte('');
                  }}
                />
                <span>Importe total</span>
              </label>
            )}
          </div>
          {otraMoneda && (
            <Campo
              etiqueta="Tipo de cambio"
              className="sm:col-span-2"
              ayuda={
                sugerido.data
                  ? `${sugerido.data.fuente === 'PROYECTO' ? 'Fijo de la obra' : sugerido.data.fuente === 'ARCA' ? 'Cotización oficial de ARCA' : 'Dólar oficial, venta'}: ${dinero(sugerido.data.tipoCambio)}. Podés cambiarlo.`
                  : sugerido.isError
                    ? 'No se pudo traer la cotización: cargalo a mano.'
                    : 'Buscando la cotización…'
              }
            >
              <EntradaNumero value={tipoCambio} onValueChange={setTipoCambio} required={!sugerido.data} mayorACero placeholder={sugerido.data && dinero(sugerido.data.tipoCambio)} maxDecimales={4} sinNegativos />
            </Campo>
          )}
        </div>
        {equivalente !== null && <Aviso tono="azul">Cancela {dinero(equivalente, proyecto.moneda)} de la obra.</Aviso>}
        <Campo etiqueta="Observaciones">
          <Entrada value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={1000} />
        </Campo>
        {tieneRecibos && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={conRecibo} onChange={(e) => setConRecibo(e.target.checked)} />
            <span>
              Generar el recibo
              {!conRecibo && <span className="block text-xs text-fk-gris-texto">No se hace recibo: el cobro queda anotado en la obra.</span>}
            </span>
          </label>
        )}
        <AlertaError error={guardar.error} />
        <Pie
          onCerrar={onCerrar}
          cargando={guardar.isPending}
          texto={conRecibo ? 'Generar recibo' : 'Registrar cobro'}
        />
      </form>
    </Modal>
  );
}

/** Trabajo adicional: algo que no estaba en el precio. Se suma a lo que falta cobrar de la obra, con fecha de hoy. */
export function AdicionalModal({ proyecto, onCerrar }: { proyecto: ProyectoDetalle; onCerrar: () => void }) {
  const { pedir } = useApi();
  const alGuardar = useAlGuardar(proyecto.id, onCerrar);
  const [concepto, setConcepto] = useState('');
  const [importe, setImporte] = useState('');
  const guardar = useMutation({
    meta: { exito: 'Adicional sumado.', error: 'No se pudo sumar el adicional.' },
    mutationFn: () =>
      pedir<ProyectoDetalle>(`/proyectos/${proyecto.id}/adicionales`, 'POST', {
        fecha: hoy(),
        concepto: concepto.trim(),
        importe: Number(importe).toFixed(2),
        fechaVencimiento: null,
      }),
    onSuccess: alGuardar,
  });
  useCambiosSinGuardar([concepto, importe], guardar);
  return (
    <Modal abierto titulo="Sumar adicional" onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <Campo etiqueta="Concepto">
          <Entrada
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            required
            maxLength={120}
            placeholder="Canaleta adicional"
            autoFocus
          />
        </Campo>
        <Campo etiqueta={`Importe (${proyecto.moneda === 'USD' ? 'dólares' : 'pesos'})`}>
          <EntradaNumero value={importe} onValueChange={setImporte} sinNegativos required mayorACero />
        </Campo>
        <AlertaError error={guardar.error} />
        <Pie onCerrar={onCerrar} cargando={guardar.isPending} texto="Sumar" />
      </form>
    </Modal>
  );
}

/** Monto acordado y plan. Los hitos con cobros solo cambian descripción y vencimiento. */
export function PlanModal({ proyecto, onCerrar }: { proyecto: ProyectoDetalle; onCerrar: () => void }) {
  const { pedir } = useApi();
  const alGuardar = useAlGuardar(proyecto.id, onCerrar);
  const [montoAcordado, setMontoAcordado] = useState(proyecto.montoAcordado ?? '');
  const [hitos, setHitos] = useState<HitoEditable[]>(() =>
    proyecto.hitos.map((h) => ({
      id: h.id,
      clave: h.id,
      descripcion: h.descripcion,
      importe: h.importe,
      fechaVencimiento: h.fechaVencimiento ?? '',
      bloqueado: !h.editable,
    })),
  );
  const descuadre = Boolean(montoAcordado) && hitos.length > 0 && Math.abs(sumaHitos(hitos) - Number(montoAcordado)) > 0.004;
  const guardar = useMutation({
    meta: { exito: 'Plan actualizado.', error: 'No se pudo guardar el plan.' },
    mutationFn: () =>
      pedir<ProyectoDetalle>(`/proyectos/${proyecto.id}/plan`, 'PUT', {
        montoAcordado: montoAcordado ? Number(montoAcordado).toFixed(2) : null,
        hitos: montoAcordado ? hitosParaEnviar(hitos) : [],
      }),
    onSuccess: alGuardar,
  });
  useCambiosSinGuardar([montoAcordado, hitosParaEnviar(hitos)], guardar);
  return (
    <Modal abierto titulo="Monto acordado y plan de pagos" onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <Campo etiqueta="Monto acordado" ayuda="Si ya hubo cobros, sumá lo nuevo como adicional.">
          <EntradaNumero
            value={montoAcordado}
            onValueChange={(v) => {
              // Los pagos sin cobros mantienen su porcentaje.
              setHitos((hs) => reescalar(hs, montoAcordado, v));
              setMontoAcordado(v);
            }}
            sinNegativos
          />
        </Campo>
        {montoAcordado && <EditorPlan hitos={hitos} onCambiar={setHitos} montoAcordado={montoAcordado} moneda={proyecto.moneda} />}
        <AlertaError error={guardar.error} />
        <Pie onCerrar={onCerrar} cargando={guardar.isPending} texto="Guardar plan" deshabilitado={descuadre} />
      </form>
    </Modal>
  );
}

/** Nombre, ubicación, estado, modo de IVA y tipo de cambio fijo. */
export function DatosProyectoModal({ proyecto, onCerrar }: { proyecto: ProyectoDetalle; onCerrar: () => void }) {
  const { pedir } = useApi();
  const alGuardar = useAlGuardar(proyecto.id, onCerrar);
  const [nombre, setNombre] = useState(proyecto.nombre);
  const [ubicacion, setUbicacion] = useState(proyecto.ubicacion ?? '');
  const [estado, setEstado] = useState<EstadoProyecto>(proyecto.estado);
  const [modoIva, setModoIva] = useState<ModoIvaProyecto>(proyecto.modoIva);
  const [tipoCambioFijo, setTipoCambioFijo] = useState(proyecto.tipoCambioFijo ?? '');
  const [observaciones, setObservaciones] = useState(proyecto.observaciones ?? '');
  const guardar = useMutation({
    meta: { exito: 'Cambios guardados.', error: 'No se pudieron guardar los cambios.' },
    mutationFn: () =>
      pedir<ProyectoDetalle>(`/proyectos/${proyecto.id}`, 'PATCH', {
        nombre: nombre.trim(),
        ubicacion: ubicacion.trim() || null,
        estado,
        modoIva,
        tipoCambioFijo: tipoCambioFijo || null,
        observaciones: observaciones.trim() || null,
        ...(estado !== 'EN_CURSO' && !proyecto.fechaFin ? { fechaFin: hoy() } : {}),
      }),
    onSuccess: alGuardar,
  });
  useCambiosSinGuardar([nombre, ubicacion, estado, modoIva, tipoCambioFijo, observaciones], guardar);
  return (
    <Modal abierto titulo="Editar datos" onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <Campo etiqueta="Nombre">
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={200} />
        </Campo>
        <Campo etiqueta="Ubicación">
          <Entrada value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} maxLength={300} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Estado" ayuda="Para archivarla. Si todavía te deben, la deuda sigue en la cuenta.">
            <Selector value={estado} onChange={(e) => setEstado(e.target.value as EstadoProyecto)}>
              {Object.entries(ESTADOS_PROYECTO).map(([v, t]) => (
                <option key={v} value={v}>
                  {t.texto}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="IVA" ayuda={MODOS_IVA_AYUDA[modoIva]}>
            <Selector value={modoIva} onChange={(e) => setModoIva(e.target.value as ModoIvaProyecto)}>
              {Object.entries(MODOS_IVA).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Tipo de cambio fijo" ayuda="Vacío: la cotización oficial del día.">
            <EntradaNumero value={tipoCambioFijo} onValueChange={setTipoCambioFijo} maxDecimales={4} sinNegativos />
          </Campo>
        </div>
        <Campo etiqueta="Observaciones">
          <Entrada value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={2000} />
        </Campo>
        {modoIva !== proyecto.modoIva && <Aviso tono="azul">Al guardar se recalcula lo que suma cada factura de la obra.</Aviso>}
        <AlertaError error={guardar.error} />
        <Pie onCerrar={onCerrar} cargando={guardar.isPending} texto="Guardar" />
      </form>
    </Modal>
  );
}
