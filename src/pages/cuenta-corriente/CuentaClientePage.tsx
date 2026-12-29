import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarClock, CircleCheck, FileText, HandCoins, HardHat, Link2, ListTree, ListFilter, Pencil, Plus, Trash2, Wallet, type LucideIcon } from 'lucide-react';
import { EsqueletoPagina, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import {
  AlertaError,
  Boton,
  BotonIcono,
  ContenedorTabla,
  EncabezadoPagina,
  Entrada,
  Etiqueta,
  EtiquetaEstado,
  Selector,
  Tarjeta,
  Vacio,
  FiltrosMovil,
  Campo,
} from '@/components/ui';
import { grupoOpciones, hayParaFiltrar, opcionesUtiles } from '@/lib/filtros';
import { dinero, documentoCliente, ESTADOS_CC, fecha, normalizarBusqueda, VENCIDO } from '@/lib/formato';
import { useEmpresa, useObrasEnCuenta } from '@/lib/modulos';
import type { CuentaClienteCc, Moneda, MovimientoCc, ProyectoResumen } from '@/lib/tipos';
import { toast } from '@/lib/toasts';
import { useApi } from '@/lib/useApi';
import { PanelObra } from '@/pages/proyectos/PanelObra';
import { CobrarModal } from './CobrarModal';
import { cobrable } from './cobrable';
import { Indicador } from './CuentaCorrientePage';
import { EliminarMovimientoModal, ImputacionesModal, ImputarModal, MovimientoModal, VencimientoModal } from './modalesCuenta';

type Filtro = 'todos' | 'pendientes' | 'a-cuenta';

const FILTROS: Array<{ id: Filtro; texto: string; icono: LucideIcon }> = [
  { id: 'todos', texto: 'Todos', icono: ListFilter },
  { id: 'pendientes', texto: 'Sin cobrar', icono: CalendarClock },
  { id: 'a-cuenta', texto: 'Cobros a cuenta', icono: HandCoins },
];

function cumpleFiltro(m: MovimientoCc, filtro: Filtro): boolean {
  if (filtro === 'todos') return true;
  return m.tipo === (filtro === 'pendientes' ? 'DEBE' : 'HABER') && Number(m.pendiente) > 0;
}

/** Busca por lo que se lee en la fila: concepto, número, obra, observaciones, fecha e importe ("13.385" o "13385"). */
function coincide(m: MovimientoCc, buscado: string): boolean {
  if (!buscado) return true;
  const textos = [m.concepto, m.numero, m.proyecto?.nombre, m.observaciones, fecha(m.fecha), dinero(m.importe, m.moneda), String(Number(m.importe))];
  return normalizarBusqueda(textos.filter(Boolean).join(' ')).includes(buscado);
}

type AccionFila = 'cobrar' | 'editar' | 'imputar' | 'imputaciones' | 'vencimiento' | 'eliminar';

type ModalCuenta = { tipo: 'nuevo' } | { tipo: 'cobrar'; movimiento?: MovimientoCc } | { tipo: Exclude<AccionFila, 'cobrar'>; movimiento: MovimientoCc } | null;

/** Link al comprobante o recibo del que sale el movimiento (los manuales no tienen). */
function rutaOrigen(m: { comprobanteId: string | null; reciboId: string | null }): string | null {
  if (m.comprobanteId) return `/comprobantes/${m.comprobanteId}`;
  if (m.reciboId) return `/comprobantes/recibos/${m.reciboId}`;
  return null;
}

/** La cuenta de un cliente: saldo por moneda y el estado de cuenta con debe, haber, pendiente e imputaciones. */
export function CuentaClientePage() {
  const { clienteId = '' } = useParams();
  const { pedir } = useApi();
  // Cobrar hace un recibo: sin ese módulo, los pagos se anotan con un movimiento manual.
  const { tiene, etiqueta, etiquetaMin } = useEmpresa();
  const conRecibos = tiene('recibos');
  const navigate = useNavigate();
  // Cada obra del cliente es un filtro más de su cuenta (`?obra=`): ahí se ve y se cobra.
  const obrasEnCuenta = useObrasEnCuenta();
  const [params, setParams] = useSearchParams();
  const obraId = obrasEnCuenta ? (params.get('obra') ?? '') : '';
  const obrasQ = useQuery({
    queryKey: ['proyectos', `clienteId=${clienteId}`],
    queryFn: () => pedir<ProyectoResumen[]>(`/proyectos?clienteId=${encodeURIComponent(clienteId)}`),
    enabled: obrasEnCuenta,
  });
  // En curso primero; las canceladas no se ofrecen, salvo la que está abierta.
  const obras = useMemo(
    () => (obrasQ.data ?? []).filter((o) => o.estado !== 'CANCELADO' || o.id === obraId).sort((a, b) => Number(a.estado !== 'EN_CURSO') - Number(b.estado !== 'EN_CURSO')),
    [obrasQ.data, obraId],
  );
  const elegidas = [
    { id: '', texto: 'Toda la cuenta', icono: Wallet, apagada: false },
    ...obras.map((o) => ({ id: o.id, texto: o.nombre, icono: o.estado === 'EN_CURSO' ? HardHat : CircleCheck, apagada: o.estado !== 'EN_CURSO' })),
  ];
  const nombreObra = obras.find((o) => o.id === obraId)?.nombre;
  // Entre la cuenta y sus obras es la misma pantalla: no suma pasos al "atrás" del navegador.
  const elegirObra = (id: string) => setParams(id ? { obra: id } : {}, { replace: true });
  const [elegido, setFiltro] = useState<Filtro>('todos');
  const [monedaElegida, setMoneda] = useState<Moneda | ''>('');
  const [busqueda, setBusqueda] = useState('');
  const [modal, setModal] = useState<ModalCuenta>(null);

  const { data, error } = useQuery({
    queryKey: ['cuenta-corriente', 'cuenta', clienteId],
    queryFn: () => pedir<CuentaClienteCc>(`/cuenta-corriente/cuentas/${encodeURIComponent(clienteId)}`),
  });

  const monedas = useMemo(() => [...new Set((data?.movimientos ?? []).map((m) => m.moneda))], [data]);
  const movimientos = data?.movimientos;
  const conMonedas = hayParaFiltrar(movimientos?.length) && monedas.length > 1;
  const moneda = conMonedas ? monedaElegida : '';
  const { opciones, valor: filtro } = opcionesUtiles(FILTROS, 'todos', elegido, movimientos?.length, (id) => (movimientos ?? []).filter((m) => cumpleFiltro(m, id)).length);
  const conBusqueda = hayParaFiltrar(movimientos?.length);
  const buscado = conBusqueda ? normalizarBusqueda(busqueda.trim()) : '';
  const visibles = useMemo(
    () => (data?.movimientos ?? []).filter((m) => (!moneda || m.moneda === moneda) && cumpleFiltro(m, filtro) && coincide(m, buscado)),
    [data, filtro, moneda, buscado],
  );
  const pendientesDebe = useMemo(
    () => (data?.movimientos ?? []).filter((m) => m.tipo === 'DEBE' && Number(m.pendiente) > 0).reverse(),
    [data],
  );
  // Monedas con cobros a cuenta: solo ahí tiene sentido aplicar uno a una deuda.
  const monedasACuenta = useMemo(
    () => new Set((data?.movimientos ?? []).filter((m) => m.tipo === 'HABER' && Number(m.pendiente) > 0).map((m) => m.moneda)),
    [data],
  );

  if (error) return <AlertaError error={error} />;
  if (!data)
    return (
      <EsqueletoPagina migas={[{ texto: 'Cuenta corriente', a: '/cuenta-corriente' }]} indicadores={2}>
        <EsqueletoTarjeta>
          <EsqueletoTabla columnas={5} numericas={[3, 4]} />
        </EsqueletoTarjeta>
      </EsqueletoPagina>
    );
  const { cliente } = data;
  const saldos = data.saldos.length ? data.saldos : [{ moneda: cliente.monedaPreferida, saldo: '0' }];

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={cliente.razonSocial}
        tituloEnBarra
        migas={[
          { texto: 'Cuenta corriente', a: '/cuenta-corriente' },
          ...(obraId ? [{ texto: cliente.razonSocial, a: `/cuenta-corriente/${encodeURIComponent(cliente.id)}` }, { texto: nombreObra ?? etiqueta }] : [{ texto: cliente.razonSocial }]),
        ]}
        junto={!cliente.activo && <Etiqueta>Inactivo</Etiqueta>}
      />

      {/* Sus obras: cada una es un filtro de la cuenta. Con una elegida, se ve y se cobra esa. */}
      {obrasEnCuenta && (
        <div className="flex flex-wrap items-center gap-2">
          {obras.length > 0 && (
            <div role="radiogroup" aria-label={`Elegir ${etiquetaMin}`} className="flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {elegidas.map((x) => (
                <button
                  key={x.id || 'cuenta'}
                  type="button"
                  role="radio"
                  aria-checked={obraId === x.id}
                  onClick={() => elegirObra(x.id)}
                  className={`inline-flex min-h-10 max-w-64 shrink-0 items-center gap-2 rounded-fk border px-3 text-sm font-medium transition-colors ${
                    obraId === x.id
                      ? 'border-fk-fiordo bg-fk-fiordo text-fk-blanco'
                      : `border-fk-borde bg-fk-blanco hover:bg-fk-niebla hover:text-fk-fiordo ${x.apagada ? 'text-fk-gris-texto' : 'text-fk-grafito'}`
                  }`}
                >
                  <x.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  <span className="truncate">{x.texto}</span>
                </button>
              ))}
            </div>
          )}
          <Boton variante="fantasma" aria-label={`Nueva ${etiquetaMin}`} onClick={() => navigate(`/proyectos/nuevo?cliente=${encodeURIComponent(cliente.id)}`)}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            {etiqueta}
          </Boton>
        </div>
      )}

      {obraId ? (
        <PanelObra key={obraId} id={obraId} enCuenta />
      ) : (
        <>

          <div className="grid gap-4 sm:auto-cols-fr sm:grid-flow-col">
            {saldos.map((s) => {
              const n = Number(s.saldo);
              return (
                <Indicador
                  key={s.moneda}
                  titulo={`Saldo en ${s.moneda === 'ARS' ? 'pesos' : 'dólares'}`}
                  valor={dinero(Math.abs(n), s.moneda)}
                  ayuda={
                    s.exigible !== undefined && s.exigible !== s.saldo
                      ? `Para cobrar hoy: ${dinero(s.exigible, s.moneda)}. El resto, según avance de ${etiquetaMin}.`
                      : n > 0
                        ? 'Lo que el cliente debe.'
                        : n < 0
                          ? 'A favor del cliente.'
                          : 'Sin deuda.'
                  }
                />
              );
            })}
            <section className="rounded-fk border border-fk-borde bg-fk-blanco px-5 py-4 text-sm">
              <h2 className="fk-etiqueta">Cliente</h2>
              <p className="mt-2 tabular-nums">{documentoCliente(cliente)}</p>
              <p className="mt-1 text-fk-gris-texto">
                {cliente.diasVencimiento != null ? `Vence a los ${cliente.diasVencimiento} días` : 'Sin días de vencimiento'} ·{' '}
                <Link to={`/clientes/${cliente.id}`} className="font-medium text-fk-fiordo underline underline-offset-2">
                  Ver ficha
                </Link>
              </p>
            </section>
          </div>

          <Tarjeta
            titulo="Movimientos"
            filtros={
              conBusqueda && (
                <>
                  <Entrada type="search" placeholder="Buscar" aria-label="Buscar por concepto, número, fecha o importe" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="sm:max-w-sm" />
                  <FiltrosMovil
                    grupos={[grupoOpciones('Movimientos', opciones, filtro, setFiltro)]}
                    activos={moneda ? 1 : 0}
                    onLimpiar={() => setMoneda('')}
                  >
                    {conMonedas && (
                      <Campo etiqueta="Moneda">
                        <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda | '')}>
                          <option value="">Todas las monedas</option>
                          <option value="ARS">Pesos</option>
                          <option value="USD">Dólares</option>
                        </Selector>
                      </Campo>
                    )}
                  </FiltrosMovil>
                </>
              )
            }
            acciones={
              <div className="flex flex-wrap gap-2 empty:hidden max-sm:w-full max-sm:[&>*]:grow">
                {data.movimientos.length > 0 && (
                  <Boton variante={conRecibos ? 'terciario' : undefined} onClick={() => setModal({ tipo: 'nuevo' })}>
                    <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
                    Movimiento manual
                  </Boton>
                )}
                {conRecibos && (
                  <Boton onClick={() => setModal({ tipo: 'cobrar' })}>
                    <HandCoins className="h-4 w-4" strokeWidth={2} aria-hidden />
                    Cobrar
                  </Boton>
                )}
              </div>
            }
          >
            {(opciones.length > 0 || conMonedas) && (
              <div className="mb-5 flex flex-wrap items-center gap-3 max-sm:hidden">
                <div role="radiogroup" aria-label="Filtrar movimientos" className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
                  {opciones.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      role="radio"
                      aria-checked={filtro === f.id}
                      onClick={() => setFiltro(f.id)}
                      className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-fk px-3 text-sm font-medium transition-colors ${
                        filtro === f.id ? 'bg-fk-fiordo text-fk-blanco' : 'text-fk-gris-texto hover:bg-fk-niebla hover:text-fk-fiordo'
                      }`}
                    >
                      <f.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                      {f.texto}
                    </button>
                  ))}
                </div>
                {conMonedas && (
                  <Selector aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda | '')} className="ml-auto w-auto">
                    <option value="">Todas las monedas</option>
                    <option value="ARS">Pesos</option>
                    <option value="USD">Dólares</option>
                  </Selector>
                )}
              </div>
            )}

            {data.movimientos.length === 0 ? (
              <Vacio accion={<Boton variante="terciario" onClick={() => setModal({ tipo: 'nuevo' })}>Cargar saldo inicial</Boton>}>
                Todavía no hay movimientos. Las facturas emitidas y los recibos de cobro aparecen acá solos.
              </Vacio>
            ) : visibles.length === 0 ? (
              <Vacio>{buscado ? 'No hay movimientos con esa búsqueda.' : 'No hay movimientos con este filtro.'}</Vacio>
            ) : (
              <ContenedorTabla>
                <table className="fk-tabla">
                  <thead>
                    <tr>
                      <th data-movil="meta">Fecha</th>
                      <th data-movil="titulo">Comprobante</th>
                      <th data-movil="detalle" data-etiqueta-movil="Vence">
                        Vencimiento
                      </th>
                      {/* En la tarjeta, Debe o Haber (el que tiene importe) es el monto: el otro queda vacío y no se ve. */}
                      <th className="fk-num" data-movil="monto">
                        Debe
                      </th>
                      <th className="fk-num" data-movil="monto">
                        Haber
                      </th>
                      <th className="fk-num" data-movil="detalle">
                        Pendiente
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
                        conCobro={conRecibos && cobrable(m)}
                        conAplicar={!conRecibos || m.tipo === 'HABER' || !cobrable(m) || monedasACuenta.has(m.moneda)}
                        onAccion={(tipo) => setModal({ tipo, movimiento: m } as ModalCuenta)}
                      />
                    ))}
                  </tbody>
                </table>
              </ContenedorTabla>
            )}
          </Tarjeta>

          {modal?.tipo === 'cobrar' && <CobrarModal cuenta={data} desde={modal.movimiento} onCerrar={() => setModal(null)} />}
          {modal?.tipo === 'nuevo' && (
            <MovimientoModal clienteId={cliente.id} monedaInicial={cliente.monedaPreferida} pendientes={pendientesDebe} onCerrar={() => setModal(null)} />
          )}
          {modal?.tipo === 'editar' && (
            <MovimientoModal
              clienteId={cliente.id}
              monedaInicial={modal.movimiento.moneda}
              movimiento={modal.movimiento}
              pendientes={[]}
              onCerrar={() => setModal(null)}
            />
          )}
          {modal?.tipo === 'imputar' && <ImputarModal movimiento={modal.movimiento} movimientos={[...data.movimientos].reverse()} onCerrar={() => setModal(null)} />}
          {modal?.tipo === 'imputaciones' && <ImputacionesModal movimiento={modal.movimiento} onCerrar={() => setModal(null)} />}
          {modal?.tipo === 'vencimiento' && <VencimientoModal movimiento={modal.movimiento} onCerrar={() => setModal(null)} />}
          {modal?.tipo === 'eliminar' && <EliminarMovimientoModal movimiento={modal.movimiento} onCerrar={() => setModal(null)} />}
        </>
      )}
    </div>
  );
}

function FilaMovimiento({
  m,
  conCobro,
  conAplicar,
  onAccion,
}: {
  m: MovimientoCc;
  /** Deuda que se cobra desde la fila con un recibo. */
  conCobro: boolean;
  conAplicar: boolean;
  onAccion: (tipo: AccionFila) => void;
}) {
  const { tiene } = useEmpresa();
  const obrasEnCuenta = useObrasEnCuenta();
  const { verEnPestana } = useApi();
  const ruta = m.reciboId && !tiene('recibos') ? null : rutaOrigen(m);
  const esDebe = m.tipo === 'DEBE';
  const pendiente = Number(m.pendiente);
  const saldo = Number(m.saldo);
  const manual = m.origen === 'MANUAL';
  return (
    <tr>
      <td className="whitespace-nowrap tabular-nums">{fecha(m.fecha)}</td>
      <td>
        {ruta ? (
          <Link to={ruta} className="font-medium text-fk-fiordo underline-offset-2 hover:underline">
            {m.concepto}
          </Link>
        ) : (
          <span className="font-medium">{m.concepto}</span>
        )}
        {m.numero && <span className="ml-1.5 tabular-nums">{m.numero}</span>}
        {m.anulado && <span className="ml-1.5 text-xs text-fk-gris-texto">(anulado)</span>}
        {m.proyecto && (
          <Link to={obrasEnCuenta ? `?obra=${encodeURIComponent(m.proyecto.id)}` : `/proyectos/${m.proyecto.id}`} replace={obrasEnCuenta} className="block text-xs text-fk-fiordo hover:underline">
            {m.proyecto.nombre}
          </Link>
        )}
        {m.monedaOrigen && m.importeOrigen && (
          <span className="block text-xs text-fk-gris-texto">
            Pagó {dinero(m.importeOrigen, m.monedaOrigen)} a TC {dinero(m.tipoCambio ?? 0)}
          </span>
        )}
        {m.porCertificacion && Number(m.aCertificar) > 0 && (
          <span className="block text-xs text-fk-gris-texto">{dinero(m.aCertificar ?? 0, m.moneda)} según avance</span>
        )}
        {m.observaciones && <span className="block text-xs text-fk-gris-texto">{m.observaciones}</span>}
      </td>
      <td className="whitespace-nowrap tabular-nums">{esDebe ? fecha(m.fechaVencimiento) : ''}</td>
      <td className="fk-num whitespace-nowrap">{esDebe ? dinero(m.importe, m.moneda) : ''}</td>
      <td className="fk-num whitespace-nowrap">{esDebe ? '' : dinero(m.importe, m.moneda)}</td>
      <td className={`fk-num whitespace-nowrap ${pendiente === 0 ? 'text-fk-gris-texto' : ''}`}>{dinero(pendiente, m.moneda)}</td>
      <td className={`fk-num whitespace-nowrap font-medium ${saldo < 0 ? 'text-fk-ok-texto' : ''}`}>{dinero(saldo, m.moneda)}</td>
      <td className="whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5">
          <EtiquetaEstado estado={ESTADOS_CC[m.tipo][m.estado]} />
          {m.vencido && <EtiquetaEstado estado={VENCIDO} />}
        </span>
      </td>
      <td className="py-1">
        <div className="flex justify-end gap-1">
          {conCobro && <BotonIcono etiqueta="Cobrar" icono={HandCoins} onClick={() => onAccion('cobrar')} />}
          {m.reciboId && ruta && <BotonIcono etiqueta="Ver recibo" icono={FileText} onClick={() => void verEnPestana(`/recibos/${m.reciboId}/pdf`).catch((e: unknown) => toast.error('No se pudo abrir el recibo.', e instanceof Error ? e.message : undefined))} />}
          {pendiente > 0 && conAplicar && (
            <BotonIcono etiqueta={esDebe ? 'Aplicar un cobro' : 'Imputar a un comprobante'} icono={Link2} onClick={() => onAccion('imputar')} />
          )}
          {m.imputaciones.length > 0 && <BotonIcono etiqueta="Ver imputaciones" icono={ListTree} onClick={() => onAccion('imputaciones')} />}
          {esDebe && !manual && <BotonIcono etiqueta="Cambiar vencimiento" icono={CalendarClock} onClick={() => onAccion('vencimiento')} />}
          {manual && <BotonIcono etiqueta="Editar movimiento" icono={Pencil} onClick={() => onAccion('editar')} />}
          {manual && <BotonIcono etiqueta="Eliminar movimiento" icono={Trash2} peligro onClick={() => onAccion('eliminar')} />}
        </div>
      </td>
    </tr>
  );
}
