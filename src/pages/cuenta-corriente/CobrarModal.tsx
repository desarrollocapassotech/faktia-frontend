import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, FileText, Plus, Trash2 } from 'lucide-react';
import { AccionesModal, AlertaError, Ayuda, Boton, BotonCancelar, BotonIcono, Campo, claseInput, Entrada, EntradaNumero, Modal } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { dinero, documentoCliente, fecha, hoy } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { Cliente, CuentaClienteCc, Moneda, MovimientoCc, PresupuestoResumen } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { cobrable } from './cobrable';

const MEDIOS = ['Transferencia', 'Efectivo', 'Cheque', 'Mercado Pago', 'Tarjeta'];
/** Presupuestos contra los que se cobra: los que ya vio el cliente. */
const ESTADOS_COBRABLES = new Set(['ENVIADO', 'ACEPTADO']);

const aCentavos = (v: string | number) => Math.round(Number(v) * 100);
const deCentavos = (c: number) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
const nombreMov = (m: { concepto: string; numero: string | null }) => (m.numero ? `${m.concepto} ${m.numero}` : m.concepto);
const nombrePres = (p: PresupuestoResumen) => `Presupuesto ${p.numero}${p.titulo ? ` · ${p.titulo}` : ''}`;

/** Un renglón del recibo. `deuda` o `presupuesto`: de dónde salió (se le aplica el cobro). */
interface Linea {
  clave: string;
  descripcion: string;
  importe: string;
  deuda?: MovimientoCc;
  presupuesto?: PresupuestoResumen;
}

const lineaDeuda = (d: MovimientoCc): Linea => ({ clave: d.id, descripcion: `Pago ${nombreMov(d)}`, importe: Number(d.pendiente).toFixed(2), deuda: d });
const lineaPresupuesto = (p: PresupuestoResumen): Linea => ({ clave: p.id, descripcion: `Pago ${nombrePres(p)}`, importe: Number(p.total).toFixed(2), presupuesto: p });
const lineaLibre = (): Linea => ({ clave: crypto.randomUUID(), descripcion: 'Cobro a cuenta', importe: '' });

interface Hecho {
  id: string;
  numero: string | null;
  total: string;
  moneda: Moneda;
}

/**
 * Cobrar sin salir de la cuenta, todo en un modal: se elige qué paga (facturas pendientes o un
 * presupuesto del cliente), los renglones del recibo se arman solos y se pueden tocar, y al confirmar
 * se guarda el recibo aplicado a lo que cancela. Termina con el recibo a un toque.
 */
export function CobrarModal({ cuenta, desde, onCerrar }: { cuenta: CuentaClienteCc; desde?: MovimientoCc; onCerrar: () => void }) {
  const { pedir, verEnPestana } = useApi();
  const { tiene } = useEmpresa();
  const queryClient = useQueryClient();
  const { cliente } = cuenta;

  // Del más viejo al más nuevo (la cuenta viene al revés).
  const deudas = useMemo(() => [...cuenta.movimientos].reverse().filter(cobrable), [cuenta]);
  const conPresupuestos = tiene('presupuestos');
  const presupuestosQ = useQuery({
    queryKey: ['presupuestos', 'cliente', cliente.id],
    queryFn: () => pedir<PresupuestoResumen[]>(`/presupuestos?clienteId=${encodeURIComponent(cliente.id)}`),
    enabled: conPresupuestos,
  });
  const presupuestos = useMemo(() => (presupuestosQ.data ?? []).filter((p) => ESTADOS_COBRABLES.has(p.estado)), [presupuestosQ.data]);

  const monedaInicial = desde?.moneda ?? deudas[0]?.moneda ?? cliente.monedaPreferida;
  const [lineas, setLineas] = useState<Linea[]>(() => {
    const elegidas = desde ? [desde] : deudas.filter((d) => d.moneda === monedaInicial);
    return elegidas.length ? elegidas.map(lineaDeuda) : [lineaLibre()];
  });
  // Cliente sin deudas y con un solo presupuesto para cobrar: ya viene elegido.
  const preelegido = useRef(false);
  useEffect(() => {
    if (preelegido.current || !presupuestosQ.data) return;
    preelegido.current = true;
    if (!desde && deudas.length === 0 && presupuestos.length === 1) setLineas([lineaPresupuesto(presupuestos[0])]);
  }, [presupuestosQ.data, presupuestos, desde, deudas.length]);
  const presupuesto = lineas.find((l) => l.presupuesto)?.presupuesto;
  const monedaDeuda: Moneda = presupuesto?.moneda ?? lineas.find((l) => l.deuda)?.deuda?.moneda ?? monedaInicial;
  // En qué moneda paga el cliente. Los renglones van en esa moneda; si no es la de la deuda, se convierte con el dólar.
  const [pagoElegido, setPagoElegido] = useState<Moneda | null>(null);
  const monedaPago: Moneda = pagoElegido ?? monedaDeuda;
  const vinculado = lineas.some((l) => l.deuda || l.presupuesto);
  const conCambio = vinculado && monedaPago !== monedaDeuda;
  const cotizacion = useQuery({
    queryKey: ['cuenta-corriente', 'cotizacion-dolar'],
    queryFn: () => pedir<{ tipoCambio: string | null }>('/cuenta-corriente/cotizacion-dolar'),
    enabled: vinculado,
    staleTime: 10 * 60_000,
  });
  const [tcEditado, setTc] = useState<string | null>(null);
  const tc = tcEditado ?? cotizacion.data?.tipoCambio ?? '';
  const tcNum = Number(tc) > 0 ? Number(tc) : 0;
  /** Centavos de una moneda a otra con el dólar cargado (sin dólar, quedan igual). */
  const convertir = (c: number, de: Moneda, a: Moneda) => (de === a || !tcNum ? c : de === 'USD' ? Math.round(c * tcNum) : Math.round(c / tcNum));
  /** Importe de una deuda o presupuesto (en su moneda) pasado a la moneda del pago, para el renglón. */
  // Solo si eligió a mano en qué moneda paga: si no, el pago sigue la moneda de lo que se cobra.
  const enPago = (l: Linea): Linea => {
    const de = l.deuda?.moneda ?? l.presupuesto?.moneda;
    return pagoElegido && de && de !== pagoElegido ? { ...l, importe: deCentavos(convertir(aCentavos(l.importe), de, pagoElegido)) } : l;
  };
  // Un presupuesto que ya es una obra se cobra como entrega de esa obra: un solo renglón.
  const comoEntrega = Boolean(presupuesto?.proyectoId);

  const [numeroEditado, setNumero] = useState<string | null>(null);
  const [fechaCobro, setFechaCobro] = useState(hoy());
  const [medio, setMedio] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const [errorPdf, setErrorPdf] = useState<unknown>(null);

  const sugerido = useQuery({
    queryKey: ['recibos', 'siguiente-numero', 'COBRO'],
    queryFn: () => pedir<{ numero: string }>('/recibos/siguiente-numero?tipo=COBRO'),
  });
  const numero = numeroEditado ?? sugerido.data?.numero ?? '';
  // El domicilio va en el recibo y la cuenta no lo trae.
  const ficha = useQuery({ queryKey: ['cliente', cliente.id], queryFn: () => pedir<Cliente>(`/clientes/${cliente.id}`) });

  const centavos = lineas.map((l) => (Number(l.importe) > 0 ? aCentavos(l.importe) : 0));
  const total = centavos.reduce((s, c) => s + c, 0);
  const incompletas = lineas.some((l, i) => !l.descripcion.trim() || !centavos[i]);

  function alternarDeuda(d: MovimientoCc) {
    setLineas((ls) => {
      if (ls.some((l) => l.deuda?.id === d.id)) {
        const resto = ls.filter((l) => l.deuda?.id !== d.id);
        return resto.length ? resto : [lineaLibre()];
      }
      // Facturas y presupuesto no se mezclan, ni monedas distintas.
      const base = ls.filter((l) => !l.presupuesto && (!l.deuda || l.deuda.moneda === d.moneda) && (l.deuda || l.importe));
      return [...base.filter((l) => l.deuda), enPago(lineaDeuda(d)), ...base.filter((l) => !l.deuda)];
    });
  }

  function alternarPresupuesto(p: PresupuestoResumen) {
    setLineas((ls) => (ls.some((l) => l.presupuesto?.id === p.id) ? [lineaLibre()] : [enPago(lineaPresupuesto(p))]));
  }

  function cambiarMonedaPago(m: Moneda) {
    if (m === monedaPago) return;
    // Lo vinculado se pasa a la nueva moneda con el dólar; un cobro suelto solo cambia de moneda.
    if (vinculado) setLineas((ls) => ls.map((l) => (Number(l.importe) > 0 ? { ...l, importe: deCentavos(convertir(aCentavos(l.importe), monedaPago, m)) } : l)));
    setPagoElegido(m);
  }

  /** Lo que cancela un renglón en la moneda de su deuda, sin pasarse de lo pendiente. */
  const aDeuda = (c: number, tope?: string) => {
    const v = convertir(c, monedaPago, monedaDeuda);
    return tope === undefined ? v : Math.min(v, aCentavos(tope));
  };

  function cambiar(clave: string, campo: 'descripcion' | 'importe', valor: string) {
    setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, [campo]: valor } : l)));
  }

  const cobrar = useMutation({
    meta: { error: 'No se pudo registrar el cobro.' },
    mutationFn: async (): Promise<Hecho> => {
      if (conCambio && !tcNum) throw new Error('Cargá el valor del dólar para convertir el cobro.');
      const totalTexto = deCentavos(total);
      const moneda = monedaPago;
      const cambio = conCambio ? { tipoCambio: String(tcNum) } : {};
      const num = numero.trim() || undefined;
      if (comoEntrega && presupuesto?.proyectoId) {
        const r = await pedir<{ reciboId: string | null }>(`/proyectos/${presupuesto.proyectoId}/entregas`, 'POST', {
          fecha: fechaCobro,
          moneda,
          importe: totalTexto,
          medioPago: medio || undefined,
          observaciones: observaciones.trim() || undefined,
          numero: num,
          concepto: lineas[0].descripcion.trim(),
          ...cambio,
        });
        return { id: r.reciboId ?? '', numero: num ?? null, total: totalTexto, moneda };
      }
      const recibo = await pedir<{ id: string; numero: string | null }>('/recibos', 'POST', {
        tipo: 'COBRO',
        numero: num,
        fecha: fechaCobro,
        moneda,
        clienteId: cliente.id,
        ...(conCambio ? { monedaImputacion: monedaDeuda, ...cambio } : {}),
        contraparte: {
          nombre: cliente.razonSocial,
          documento: cliente.tipoDocumento === 'CONSUMIDOR_FINAL' ? undefined : documentoCliente(cliente),
          domicilio: ficha.data?.domicilio || undefined,
        },
        items: lineas.map((l, i) => ({ descripcion: l.descripcion.trim(), cantidad: '1', importe: deCentavos(centavos[i]) })),
        total: totalTexto,
        medioPago: medio || undefined,
        observaciones: observaciones.trim() || undefined,
        // Cada factura se cancela hasta lo que dice su renglón; el presupuesto queda anotado en el recibo.
        comprobantesAplicados: lineas.flatMap((l, i) =>
          l.deuda?.comprobanteId
            ? [{ descripcion: `${nombreMov(l.deuda)} del ${fecha(l.deuda.fecha)}`, importe: deCentavos(aDeuda(centavos[i], l.deuda.pendiente)), comprobanteId: l.deuda.comprobanteId }]
            : l.presupuesto
              ? [{ descripcion: `${nombrePres(l.presupuesto)} del ${fecha(l.presupuesto.fecha)}`.slice(0, 200), importe: deCentavos(aDeuda(centavos[i])) }]
              : [],
        ),
      });
      // Las deudas cargadas a mano (saldo inicial, ajustes) no son comprobantes: se imputan al cobro que dejó el recibo.
      const manuales = lineas.map((l, i) => ({ l, c: centavos[i] })).filter(({ l, c }) => l.deuda && !l.deuda.comprobanteId && c > 0);
      if (manuales.length) {
        const actual = await queryClient.fetchQuery({
          queryKey: ['cuenta-corriente', 'cuenta', cliente.id],
          queryFn: () => pedir<CuentaClienteCc>(`/cuenta-corriente/cuentas/${encodeURIComponent(cliente.id)}`),
          staleTime: 0,
        });
        const haber = actual.movimientos.find((m) => m.reciboId === recibo.id);
        if (haber) {
          for (const { l, c } of manuales) {
            const importe = aDeuda(c, l.deuda!.pendiente);
            await pedir('/cuenta-corriente/imputaciones', 'POST', { haberId: haber.id, debeId: l.deuda!.id, importe: deCentavos(importe) });
          }
        }
      }
      return { id: recibo.id, numero: recibo.numero, total: totalTexto, moneda };
    },
    // Otro recibo pudo tomar el número sugerido: se pide de nuevo para el próximo intento.
    onError: () => void queryClient.invalidateQueries({ queryKey: ['recibos', 'siguiente-numero', 'COBRO'] }),
    onSuccess: (r) => {
      setHecho(r);
      void queryClient.invalidateQueries({ queryKey: ['cuenta-corriente'] });
      void queryClient.invalidateQueries({ queryKey: ['comprobantes'] });
      void queryClient.invalidateQueries({ queryKey: ['recibos'] });
      void queryClient.invalidateQueries({ queryKey: ['proyectos'] });
    },
  });
  useCambiosSinGuardar([lineas, numeroEditado, fechaCobro, medio, observaciones, pagoElegido, tcEditado], cobrar);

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
    if (total > 0 && !incompletas) cobrar.mutate();
  }

  if (hecho) {
    return (
      <Modal abierto titulo="Cobro registrado" onCerrar={onCerrar}>
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <CircleCheck className="h-12 w-12 text-fk-ok-texto" strokeWidth={1.5} aria-hidden />
            <p className="fk-num text-2xl font-semibold text-fk-fiordo">{dinero(hecho.total, hecho.moneda)}</p>
            {hecho.id && (
              <Link to={`/comprobantes/recibos/${hecho.id}`} className="text-sm text-fk-gris-texto underline-offset-2 hover:underline">
                Recibo {hecho.numero ?? ''}
              </Link>
            )}
          </div>
          <AlertaError error={errorPdf} />
          <AccionesModal className="justify-end max-sm:[&>*]:grow">
            {hecho.id && (
              <Boton variante="terciario" onClick={() => void verRecibo(hecho.id)}>
                <FileText className="h-4 w-4" strokeWidth={2} aria-hidden />
                Ver recibo
              </Boton>
            )}
            <Boton onClick={onCerrar}>Listo</Boton>
          </AccionesModal>
        </div>
      </Modal>
    );
  }

  const hayParaElegir = deudas.length > 0 || presupuestos.length > 0;

  return (
    <Modal abierto titulo="Cobrar" onCerrar={() => !cobrar.isPending && onCerrar()} ancho="grande">
      <form onSubmit={enviar} className="space-y-6">
        <p className="-mt-1 truncate text-sm text-fk-gris-texto">
          <span className="font-medium text-fk-grafito">{cliente.razonSocial}</span>
          {cliente.tipoDocumento !== 'CONSUMIDOR_FINAL' && <span className="tabular-nums"> · {documentoCliente(cliente)}</span>}
        </p>

        {hayParaElegir && (
          <section aria-label="Qué paga" className="space-y-3">
            {deudas.length > 0 && (
              <Grupo titulo="Facturas" ayuda="Lo que el cliente debe. Marcá lo que te pagó.">
                {deudas.map((d) => {
                  const elegida = lineas.some((l) => l.deuda?.id === d.id);
                  return (
                    <Opcion
                      key={d.id}
                      elegida={elegida}
                      onElegir={() => alternarDeuda(d)}
                      titulo={nombreMov(d)}
                      detalle={`${fecha(d.fecha)}${d.vencido ? ' · vencida' : ''}`}
                      alerta={d.vencido}
                      importe={dinero(d.pendiente, d.moneda)}
                    />
                  );
                })}
              </Grupo>
            )}
            {presupuestos.length > 0 && (
              <Grupo titulo="Presupuestos" ayuda="El recibo se arma con el total del presupuesto. Si es una seña, cambiá el importe.">
                {presupuestos.map((p) => (
                  <Opcion
                    key={p.id}
                    elegida={presupuesto?.id === p.id}
                    onElegir={() => alternarPresupuesto(p)}
                    titulo={nombrePres(p)}
                    detalle={fecha(p.fecha)}
                    importe={dinero(p.total, p.moneda)}
                  />
                ))}
              </Grupo>
            )}
          </section>
        )}

        <section className="space-y-2">
          <div className="hidden grid-cols-12 gap-3 text-[13px] font-semibold text-fk-grafito sm:grid">
            <span className="col-span-8">Concepto</span>
            <span className="col-span-3 text-right">Importe</span>
          </div>
          {lineas.map((l, i) => (
            <div key={l.clave} data-fila={i + 1} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-12 sm:gap-3">
              <Campo etiqueta="Concepto" claseRotulo="sr-only" className="col-span-2 sm:col-span-8">
                <Entrada value={l.descripcion} onChange={(e) => cambiar(l.clave, 'descripcion', e.target.value)} maxLength={comoEntrega ? 300 : 500} required />
              </Campo>
              <Campo etiqueta="Importe" claseRotulo="sr-only" className="sm:col-span-3">
                <EntradaNumero value={l.importe} onValueChange={(v) => cambiar(l.clave, 'importe', v)} sinNegativos required mayorACero />
              </Campo>
              <div className="flex items-start justify-end sm:col-span-1">
                {lineas.length > 1 && (
                  <BotonIcono etiqueta={`Quitar renglón ${i + 1}`} icono={Trash2} peligro onClick={() => setLineas((ls) => ls.filter((x) => x.clave !== l.clave))} className="mt-1" />
                )}
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 border-t border-fk-borde pt-3">
            {!comoEntrega && lineas.length < 50 ? (
              <Boton variante="fantasma" onClick={() => setLineas((ls) => [...ls, { ...lineaLibre(), descripcion: '' }])} disabled={incompletas}>
                <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
                Agregar renglón
              </Boton>
            ) : (
              <span />
            )}
            <span className="fk-num text-xl font-semibold text-fk-fiordo">{dinero(total / 100, monedaPago)}</span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div role="radiogroup" aria-label="Paga en" className="grid grid-cols-2 gap-1 rounded-fk bg-fk-niebla p-1">
                {(['ARS', 'USD'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={monedaPago === m}
                    onClick={() => cambiarMonedaPago(m)}
                    className={`min-h-8 rounded-fk px-3 text-sm font-medium transition-colors ${monedaPago === m ? 'bg-fk-blanco text-fk-fiordo shadow-sm' : 'text-fk-gris-texto'}`}
                  >
                    {m === 'ARS' ? 'Pesos' : 'Dólares'}
                  </button>
                ))}
              </div>
              {conCambio && (
                <Campo etiqueta="Dólar" className="w-36" ayuda={!tcNum && !cotizacion.isLoading ? 'Cargalo a mano.' : undefined}>
                  <EntradaNumero value={tc} onValueChange={setTc} maxDecimales={4} sinNegativos required mayorACero placeholder="1612,50" />
                </Campo>
              )}
              {conCambio && (
                <Ayuda etiqueta="Ayuda: dólar" className="mb-2.5">
                  Dólar oficial al medio: compra más venta, dividido dos. Lo podés cambiar.
                </Ayuda>
              )}
            </div>
            {conCambio && tcNum > 0 && total > 0 && (
              <span className="fk-num text-sm text-fk-gris-texto">Cancela {dinero(aDeuda(total) / 100, monedaDeuda)}</span>
            )}
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-12">
          <Campo etiqueta="Número" className="sm:col-span-3">
            <Entrada value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={30} placeholder="0001-00000001" />
          </Campo>
          <Campo etiqueta="Fecha" className="sm:col-span-3">
            <Entrada type="date" value={fechaCobro} max={hoy()} onChange={(e) => setFechaCobro(e.target.value)} required />
          </Campo>
          <Campo etiqueta="Observaciones" className="sm:col-span-6">
            <textarea rows={1} className={`${claseInput} min-h-10 resize-y`} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={1000} />
          </Campo>
        </div>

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

        <AlertaError error={cobrar.error ?? sugerido.error ?? presupuestosQ.error} />
        <AccionesModal className="justify-end max-sm:[&>button]:grow">
          <BotonCancelar onClick={onCerrar} disabled={cobrar.isPending} />
          <Boton type="submit" cargando={cobrar.isPending} disabled={sugerido.isLoading || ficha.isLoading}>
            {total > 0 ? `Cobrar ${dinero(total / 100, monedaPago)}` : 'Cobrar'}
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}

function Grupo({ titulo, ayuda, children }: { titulo: string; ayuda: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="fk-etiqueta mb-1.5 flex items-center gap-1">
        {titulo}
        <Ayuda etiqueta={`Ayuda: ${titulo}`}>{ayuda}</Ayuda>
      </h3>
      <ul className="max-h-56 divide-y divide-fk-borde overflow-y-auto rounded-fk border border-fk-borde text-sm">{children}</ul>
    </div>
  );
}

function Opcion({
  elegida,
  onElegir,
  titulo,
  detalle,
  alerta,
  importe,
}: {
  elegida: boolean;
  onElegir: () => void;
  titulo: string;
  detalle: string;
  alerta?: boolean;
  importe: string;
}) {
  return (
    <li>
      <label className={`flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 ${elegida ? 'bg-fk-niebla/60' : 'hover:bg-fk-niebla'}`}>
        {/* Un presupuesto a la vez (elegir otro reemplaza al anterior), y se destilda tocándolo de nuevo. */}
        <input type="checkbox" checked={elegida} onChange={onElegir} className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{titulo}</span>
          <span className={`block text-xs tabular-nums ${alerta ? 'text-fk-error-texto' : 'text-fk-gris-texto'}`}>{detalle}</span>
        </span>
        <span className={`fk-num whitespace-nowrap ${elegida ? 'font-medium' : 'text-fk-gris-texto'}`}>{importe}</span>
      </label>
    </li>
  );
}
