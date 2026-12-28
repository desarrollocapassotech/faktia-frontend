import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, FileText } from 'lucide-react';
import { AccionesModal, AlertaError, Boton, BotonCancelar, Campo, Entrada, EntradaNumero, Modal } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { dinero, documentoCliente, fecha, hoy } from '@/lib/formato';
import type { Cliente, CuentaClienteCc, Moneda, MovimientoCc } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { cobrable } from './cobrable';

const MEDIOS = ['Transferencia', 'Efectivo', 'Cheque', 'Mercado Pago', 'Tarjeta'];

const aCentavos = (v: string | number) => Math.round(Number(v) * 100);
const deCentavos = (c: number) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
const nombre = (m: { concepto: string; numero: string | null }) => (m.numero ? `${m.concepto} ${m.numero}` : m.concepto);

/** Cada deuda elegida se cubre del más viejo al más nuevo hasta donde alcance el importe. */
function repartir(deudas: MovimientoCc[], centavos: number) {
  let resto = centavos;
  const partes = deudas.map((d) => {
    const parte = Math.max(0, Math.min(aCentavos(d.pendiente), resto));
    resto -= parte;
    return { deuda: d, centavos: parte };
  });
  return { partes, aCuenta: Math.max(0, resto) };
}

interface Hecho {
  id: string;
  numero: string | null;
  total: string;
  moneda: Moneda;
}

/**
 * Cobrar sin salir de la cuenta: las deudas pendientes ya vienen elegidas (la de la fila, o todas), el
 * importe es lo que suman y al confirmar se guarda el recibo, aplicado a lo que cancela. Termina con el
 * recibo a un toque.
 */
export function CobrarModal({ cuenta, desde, onCerrar }: { cuenta: CuentaClienteCc; desde?: MovimientoCc; onCerrar: () => void }) {
  const { pedir, verEnPestana } = useApi();
  const queryClient = useQueryClient();
  const { cliente } = cuenta;

  // Del más viejo al más nuevo (la cuenta viene al revés).
  const pendientes = useMemo(() => [...cuenta.movimientos].reverse().filter(cobrable), [cuenta]);
  const monedas = useMemo(() => [...new Set(pendientes.map((p) => p.moneda))], [pendientes]);
  const [moneda, setMoneda] = useState<Moneda>(desde?.moneda ?? monedas[0] ?? cliente.monedaPreferida);
  const deLaMoneda = pendientes.filter((p) => p.moneda === moneda);
  const [elegidas, setElegidas] = useState<string[]>(() => (desde ? [desde.id] : pendientes.filter((p) => p.moneda === moneda).map((p) => p.id)));
  const [importe, setImporte] = useState<string | null>(null);
  const [fechaCobro, setFechaCobro] = useState(hoy());
  const [medio, setMedio] = useState('');
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const [errorPdf, setErrorPdf] = useState<unknown>(null);

  const seleccion = deLaMoneda.filter((p) => elegidas.includes(p.id));
  const totalElegido = seleccion.reduce((s, p) => s + aCentavos(p.pendiente), 0);
  const valor = importe ?? (totalElegido ? deCentavos(totalElegido) : '');
  const centavos = Number(valor) > 0 ? aCentavos(valor) : 0;
  const { partes, aCuenta } = repartir(seleccion, centavos);

  const numero = useQuery({
    queryKey: ['recibos', 'siguiente-numero', 'COBRO'],
    queryFn: () => pedir<{ numero: string }>('/recibos/siguiente-numero?tipo=COBRO'),
  });
  // El domicilio va en el recibo y la cuenta no lo trae.
  const ficha = useQuery({ queryKey: ['cliente', cliente.id], queryFn: () => pedir<Cliente>(`/clientes/${cliente.id}`) });

  const cobrar = useMutation({
    meta: { error: 'No se pudo registrar el cobro.' },
    mutationFn: async (): Promise<Hecho> => {
      const cubiertas = partes.filter((p) => p.centavos > 0);
      const items = [
        ...cubiertas.map((p) => ({ descripcion: `Pago ${nombre(p.deuda)}`, cantidad: '1', importe: deCentavos(p.centavos) })),
        ...(aCuenta > 0 ? [{ descripcion: cubiertas.length ? 'Pago a cuenta' : 'Cobro a cuenta', cantidad: '1', importe: deCentavos(aCuenta) }] : []),
      ];
      const total = deCentavos(centavos);
      const recibo = await pedir<{ id: string; numero: string | null }>('/recibos', 'POST', {
        tipo: 'COBRO',
        numero: numero.data?.numero,
        fecha: fechaCobro,
        moneda,
        clienteId: cliente.id,
        contraparte: {
          nombre: cliente.razonSocial,
          documento: cliente.tipoDocumento === 'CONSUMIDOR_FINAL' ? undefined : documentoCliente(cliente),
          domicilio: ficha.data?.domicilio || undefined,
        },
        items,
        total,
        medioPago: medio || undefined,
        // Las facturas se imputan solas con el recibo, cada una hasta su parte.
        comprobantesAplicados: cubiertas
          .filter((p) => p.deuda.comprobanteId)
          .map((p) => ({ descripcion: `${nombre(p.deuda)} del ${fecha(p.deuda.fecha)}`, importe: deCentavos(p.centavos), comprobanteId: p.deuda.comprobanteId })),
      });
      // Las deudas cargadas a mano (saldo inicial, ajustes) no son comprobantes: se imputan al cobro que dejó el recibo.
      const manuales = cubiertas.filter((p) => !p.deuda.comprobanteId);
      if (manuales.length) {
        const actual = await queryClient.fetchQuery({
          queryKey: ['cuenta-corriente', 'cuenta', cliente.id],
          queryFn: () => pedir<CuentaClienteCc>(`/cuenta-corriente/cuentas/${encodeURIComponent(cliente.id)}`),
          staleTime: 0,
        });
        const haber = actual.movimientos.find((m) => m.reciboId === recibo.id);
        if (haber) {
          for (const p of manuales) {
            await pedir('/cuenta-corriente/imputaciones', 'POST', { haberId: haber.id, debeId: p.deuda.id, importe: deCentavos(p.centavos) });
          }
        }
      }
      return { id: recibo.id, numero: recibo.numero, total, moneda };
    },
    // Otro recibo pudo tomar el número sugerido: se pide de nuevo para el próximo intento.
    onError: () => void queryClient.invalidateQueries({ queryKey: ['recibos', 'siguiente-numero', 'COBRO'] }),
    onSuccess: (r) => {
      setHecho(r);
      void queryClient.invalidateQueries({ queryKey: ['cuenta-corriente'] });
      void queryClient.invalidateQueries({ queryKey: ['comprobantes'] });
      void queryClient.invalidateQueries({ queryKey: ['recibos'] });
    },
  });
  useCambiosSinGuardar([moneda, elegidas, importe, fechaCobro, medio], cobrar);

  function alternar(id: string) {
    setElegidas((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setImporte(null);
  }

  function cambiarMoneda(m: Moneda) {
    setMoneda(m);
    setElegidas(pendientes.filter((p) => p.moneda === m).map((p) => p.id));
    setImporte(null);
  }

  async function verRecibo(id: string) {
    setErrorPdf(null);
    try {
      await verEnPestana(`/recibos/${id}/pdf`);
    } catch (err) {
      setErrorPdf(err);
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (centavos > 0) cobrar.mutate();
  }

  if (hecho) {
    return (
      <Modal abierto titulo="Cobro registrado" onCerrar={onCerrar}>
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <CircleCheck className="h-12 w-12 text-fk-ok-texto" strokeWidth={1.5} aria-hidden />
            <p className="fk-num text-2xl font-semibold text-fk-fiordo">{dinero(hecho.total, hecho.moneda)}</p>
            <Link to={`/comprobantes/recibos/${hecho.id}`} className="text-sm text-fk-gris-texto underline-offset-2 hover:underline">
              Recibo {hecho.numero ?? ''}
            </Link>
          </div>
          <AlertaError error={errorPdf} />
          <AccionesModal className="justify-end max-sm:[&>*]:grow">
            <Boton variante="terciario" onClick={() => void verRecibo(hecho.id)}>
              <FileText className="h-4 w-4" strokeWidth={2} aria-hidden />
              Ver recibo
            </Boton>
            <Boton onClick={onCerrar}>Listo</Boton>
          </AccionesModal>
        </div>
      </Modal>
    );
  }

  return (
    <Modal abierto titulo="Cobrar" onCerrar={() => !cobrar.isPending && onCerrar()}>
      <form onSubmit={enviar} className="space-y-5">
        {monedas.length > 1 && (
          <div role="radiogroup" aria-label="Moneda" className="grid grid-cols-2 gap-1 rounded-fk bg-fk-niebla p-1">
            {monedas.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={moneda === m}
                onClick={() => cambiarMoneda(m)}
                className={`min-h-9 rounded-fk text-sm font-medium transition-colors ${moneda === m ? 'bg-fk-blanco text-fk-fiordo shadow-sm' : 'text-fk-gris-texto'}`}
              >
                {m === 'ARS' ? 'Pesos' : 'Dólares'}
              </button>
            ))}
          </div>
        )}

        {deLaMoneda.length > 0 && (
          <ul aria-label="Qué paga" className="divide-y divide-fk-borde overflow-hidden rounded-fk border border-fk-borde text-sm">
            {deLaMoneda.map((p) => {
                const elegida = elegidas.includes(p.id);
                const parte = partes.find((x) => x.deuda.id === p.id)?.centavos ?? 0;
                const parcial = elegida && parte < aCentavos(p.pendiente);
                return (
                  <li key={p.id}>
                    <label className={`flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 ${elegida ? 'bg-fk-niebla/60' : 'hover:bg-fk-niebla'}`}>
                      <input type="checkbox" checked={elegida} onChange={() => alternar(p.id)} className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{nombre(p)}</span>
                        <span className={`block text-xs tabular-nums ${p.vencido ? 'text-fk-error-texto' : 'text-fk-gris-texto'}`}>
                          {fecha(p.fecha)}
                          {p.vencido && ' · vencida'}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className={`fk-num block whitespace-nowrap ${elegida ? 'font-medium' : 'text-fk-gris-texto'}`}>{dinero(p.pendiente, p.moneda)}</span>
                        {parcial && <span className="fk-num block whitespace-nowrap text-xs text-fk-pendiente-texto">cubre {dinero(parte / 100, moneda)}</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
          </ul>
        )}

        <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3">
          <Campo etiqueta="Importe">
            <EntradaNumero value={valor} onValueChange={setImporte} sinNegativos required mayorACero className="text-lg font-semibold" />
          </Campo>
          <Campo etiqueta="Fecha">
            <Entrada type="date" value={fechaCobro} max={hoy()} onChange={(e) => setFechaCobro(e.target.value)} required />
          </Campo>
        </div>
        {aCuenta > 0 && <p className="-mt-3 text-xs text-fk-gris-texto">{dinero(aCuenta / 100, moneda)} quedan a favor del cliente.</p>}

        <fieldset data-campo="Cómo pagó">
          <legend className="mb-1.5 text-[13px] font-semibold text-fk-grafito">Cómo pagó</legend>
          <div className="flex flex-wrap gap-2">
            {MEDIOS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={medio === m}
                onClick={() => setMedio((v) => (v === m ? '' : m))}
                className={`min-h-9 rounded-full border px-3 text-sm transition-colors ${
                  medio === m ? 'border-fk-fiordo bg-fk-fiordo text-fk-blanco' : 'border-fk-borde text-fk-grafito hover:bg-fk-niebla'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </fieldset>

        <AlertaError error={cobrar.error ?? numero.error} />
        <AccionesModal className="items-center justify-end max-sm:[&>button]:grow">
          <Link
            to={`/comprobantes/nuevo?tipo=recibo&modo=cobro&cliente=${encodeURIComponent(cliente.id)}&volver=cuenta`}
            className="mr-auto text-sm text-fk-gris-texto underline-offset-2 hover:text-fk-fiordo hover:underline max-sm:w-full max-sm:text-center"
          >
            Más datos
          </Link>
          <BotonCancelar onClick={onCerrar} disabled={cobrar.isPending} />
          <Boton type="submit" cargando={cobrar.isPending} disabled={!(centavos > 0) || numero.isLoading || ficha.isLoading}>
            {centavos > 0 ? `Cobrar ${dinero(centavos / 100, moneda)}` : 'Cobrar'}
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}
