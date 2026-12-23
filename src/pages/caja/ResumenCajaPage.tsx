import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { CalendarCheck, CalendarDays, CalendarRange, CalendarSearch, FileSpreadsheet, FileText, History } from 'lucide-react';
import { EsqueletoIndicadores, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AlertaError, Boton, ContenedorTabla, Desplegable, EncabezadoPagina, Entrada, Etiqueta, Tarjeta, Vacio } from '@/components/ui';
import { dinero, fecha, hoy } from '@/lib/formato';
import { useApi } from '@/lib/useApi';
import { Indicador } from '../cuenta-corriente/CuentaCorrientePage';
import { CATEGORIAS, CATEGORIAS_EGRESO, CATEGORIAS_INGRESO, ICONO_MEDIO, MEDIOS_PLURAL, TEXTO_TURNO, TURNOS, type ChequeResumen, type Medio, type ResumenCaja } from './tipos';

type Periodo = 'HOY' | 'SEMANA' | 'MES' | 'MES_PASADO' | 'OTRO';
const MIGAS = [{ texto: 'Caja', a: '/caja' }, { texto: 'Resumen' }];

const OPCIONES_PERIODO = [
  { id: 'HOY' as const, texto: 'Hoy', icono: CalendarCheck },
  { id: 'SEMANA' as const, texto: 'Esta semana', icono: CalendarDays },
  { id: 'MES' as const, texto: 'Este mes', icono: CalendarRange },
  { id: 'MES_PASADO' as const, texto: 'Mes pasado', icono: History },
  { id: 'OTRO' as const, texto: 'Otras fechas', icono: CalendarSearch },
];

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const deYmd = (s: string) => new Date(`${s}T00:00:00.000Z`);

/** Desde y hasta de cada período, con la fecha de hoy en Argentina. La semana arranca el lunes. */
function rango(periodo: Exclude<Periodo, 'OTRO'>): { desde: string; hasta: string } {
  const h = hoy();
  const d = deYmd(h);
  if (periodo === 'HOY') return { desde: h, hasta: h };
  if (periodo === 'SEMANA') {
    const lunes = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000);
    return { desde: ymd(lunes), hasta: h };
  }
  if (periodo === 'MES') return { desde: `${h.slice(0, 7)}-01`, hasta: h };
  const inicio = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  const fin = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0));
  return { desde: ymd(inicio), hasta: ymd(fin) };
}

/** Panel de la oficina: cuánto entró y salió en un período, de dónde, a quién se le pagó y los cheques. */
export function ResumenCajaPage() {
  const { pedir, descargar } = useApi();
  const [periodo, setPeriodo] = useState<Periodo>('MES');
  const [otro, setOtro] = useState(() => rango('MES'));
  const { desde, hasta } = periodo === 'OTRO' ? otro : rango(periodo);
  const { data, error } = useQuery({
    queryKey: ['caja', 'resumen', desde, hasta],
    queryFn: () => pedir<ResumenCaja>(`/caja/resumen?desde=${desde}&hasta=${hasta}`),
    enabled: Boolean(desde && hasta && desde <= hasta),
  });
  const bajar = useMutation({
    meta: { error: 'No se pudo descargar el resumen.' },
    mutationFn: (formato: 'excel' | 'pdf') =>
      descargar(`/caja/resumen/${formato}?desde=${desde}&hasta=${hasta}`, `caja_${desde}${desde === hasta ? '' : `_${hasta}`}.${formato === 'excel' ? 'xlsx' : 'pdf'}`),
  });
  const bajando = bajar.isPending ? bajar.variables : null;

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Resumen de caja"
        tituloEnBarra
        migas={MIGAS}
        inicio={
          <>
            <Desplegable etiqueta="Período" opciones={OPCIONES_PERIODO} valor={periodo} onCambiar={setPeriodo} className="sm:w-52" />
            {periodo === 'OTRO' && (
              <>
                <Entrada type="date" aria-label="Desde" value={otro.desde} max={otro.hasta} onChange={(e) => e.target.value && setOtro((x) => ({ ...x, desde: e.target.value }))} className="sm:w-44" />
                <Entrada type="date" aria-label="Hasta" value={otro.hasta} min={otro.desde} max={hoy()} onChange={(e) => e.target.value && setOtro((x) => ({ ...x, hasta: e.target.value }))} className="sm:w-44" />
              </>
            )}
          </>
        }
        acciones={
          data && (
            <>
              <Boton variante="terciario" cargando={bajando === 'excel'} disabled={bajar.isPending} onClick={() => bajar.mutate('excel')}>
                <FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Descargar Excel
              </Boton>
              <Boton variante="terciario" cargando={bajando === 'pdf'} disabled={bajar.isPending} onClick={() => bajar.mutate('pdf')}>
                <FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Descargar PDF
              </Boton>
            </>
          )
        }
      />


      {error ? (
        <AlertaError error={error} />
      ) : !data ? (
        <>
          <EsqueletoIndicadores cantidad={3} className="sm:grid-cols-3" />
          <div className="grid gap-6 xl:grid-cols-2">
            <EsqueletoTarjeta lineas={4} />
            <EsqueletoTarjeta lineas={4} />
          </div>
          <EsqueletoTarjeta>
            <EsqueletoTabla columnas={4} numericas={[1, 2, 3]} />
          </EsqueletoTarjeta>
        </>
      ) : (
        <Contenido r={data} />
      )}
    </div>
  );
}

function Contenido({ r }: { r: ResumenCaja }) {
  const saldo = Number(r.saldo);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Indicador titulo="Entró" valor={dinero(r.ingresos)} ayuda={r.desde === r.hasta ? `El ${fecha(r.desde)}.` : `Del ${fecha(r.desde)} al ${fecha(r.hasta)}.`} />
        <Indicador titulo="Salió" valor={dinero(r.egresos)} ayuda="Gastos y pagos a proveedores." />
        <Indicador titulo="Quedó" valor={dinero(r.saldo)} alerta={saldo < 0} ayuda={saldo < 0 ? 'Salió más de lo que entró.' : 'Lo que entró menos lo que salió.'} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Tarjeta titulo="De dónde entró">
          <Lista filas={CATEGORIAS_INGRESO.map((c) => ({ texto: CATEGORIAS[c].plural, icono: CATEGORIAS[c].icono, valor: r.ingresosPorCategoria[c as keyof typeof r.ingresosPorCategoria] }))} />
          <h3 className="fk-etiqueta mt-5 mb-2">Cómo entró</h3>
          <Lista
            filas={(Object.keys(MEDIOS_PLURAL) as Medio[])
              .filter((m) => m !== 'OTRO' || Number(r.ingresosPorMedio.OTRO) > 0)
              .map((m) => ({ texto: MEDIOS_PLURAL[m], icono: ICONO_MEDIO[m], valor: r.ingresosPorMedio[m] }))}
          />
        </Tarjeta>
        <Tarjeta titulo="En qué se fue">
          <Lista filas={CATEGORIAS_EGRESO.map((c) => ({ texto: CATEGORIAS[c].plural, icono: CATEGORIAS[c].icono, valor: r.egresosPorCategoria[c as keyof typeof r.egresosPorCategoria] }))} />
        </Tarjeta>
        <Tarjeta titulo="Por turno">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            {TURNOS.map((t) => (
              <div key={t.id} className="space-y-1">
                <dt className="fk-etiqueta">{t.texto}</dt>
                <dd className="tabular-nums">Entró {dinero(r.porTurno[t.id].ingresos)}</dd>
                <dd className="tabular-nums">Salió {dinero(r.porTurno[t.id].egresos)}</dd>
                <dd className="font-semibold text-fk-fiordo tabular-nums">Quedó {dinero(r.porTurno[t.id].saldo)}</dd>
              </div>
            ))}
          </dl>
        </Tarjeta>
        <Tarjeta titulo="Cheques">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="fk-etiqueta">En cartera</dt>
              <dd className="mt-1 text-base font-semibold text-fk-fiordo tabular-nums">{dinero(r.cheques.enCartera.total)}</dd>
              <dd className="text-xs text-fk-gris-texto">{r.cheques.enCartera.cantidad === 1 ? '1 cheque' : `${r.cheques.enCartera.cantidad} cheques`}</dd>
            </div>
            <div>
              <dt className="fk-etiqueta">Propios a debitar</dt>
              <dd className="mt-1 text-base font-semibold text-fk-fiordo tabular-nums">{dinero(r.cheques.propiosADebitar.total)}</dd>
              <dd className="text-xs text-fk-gris-texto">En los próximos {r.cheques.diasProximos} días.</dd>
            </div>
          </dl>
          <ChequesProximos titulo="Para cobrar pronto" cheques={r.cheques.aCobrar} />
          <ChequesProximos titulo="Se debitan pronto" cheques={r.cheques.propiosADebitar.cheques} />
        </Tarjeta>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Tarjeta titulo="Pagos a proveedores">
          <PorNombre columna="Proveedor" cantidad="Pagos" vacio="No hubo pagos a proveedores en este período." filas={r.pagosPorProveedor.map((p) => ({ id: p.proveedorId, ...p }))} />
        </Tarjeta>
        <Tarjeta titulo="Repartos por cliente">
          <PorNombre columna="Cliente" cantidad="Repartos" vacio="No hubo repartos en este período." filas={r.repartosPorCliente.map((c) => ({ id: c.clienteId, ...c }))} />
        </Tarjeta>
      </div>

      <Tarjeta titulo="Día por día">
        {r.porDia.length === 0 ? (
          <Vacio>No hay nada cargado en este período.</Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th data-movil="titulo">Día</th>
                  <th className="fk-num" data-movil="detalle">
                    Entró
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Salió
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Quedó {TEXTO_TURNO.MANANA.toLowerCase()}
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Quedó {TEXTO_TURNO.TARDE.toLowerCase()}
                  </th>
                  <th className="fk-num" data-movil="monto">
                    Quedó
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...r.porDia].reverse().map((d) => (
                  <tr key={d.fecha}>
                    <td className="whitespace-nowrap tabular-nums">{fecha(d.fecha)}</td>
                    <td className="fk-num whitespace-nowrap">{dinero(d.ingresos)}</td>
                    <td className="fk-num whitespace-nowrap">{dinero(d.egresos)}</td>
                    <td className="fk-num whitespace-nowrap">{dinero(neto(d.porTurno.MANANA))}</td>
                    <td className="fk-num whitespace-nowrap">{dinero(neto(d.porTurno.TARDE))}</td>
                    <td className={`fk-num font-medium whitespace-nowrap ${Number(d.saldo) < 0 ? 'text-fk-error-texto' : ''}`}>{dinero(d.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ContenedorTabla>
        )}
      </Tarjeta>
    </>
  );
}

/** Lo que quedó en un turno: lo que entró menos lo que salió. Solo para mostrar. */
const neto = (t: { ingresos: string; egresos: string }) => Number(t.ingresos) - Number(t.egresos);

/** Totales por proveedor o por cliente, de mayor a menor. */
function PorNombre({ columna, cantidad, vacio, filas }: { columna: string; cantidad: string; vacio: string; filas: Array<{ id: string; nombre: string; total: string; cantidad: number }> }) {
  if (filas.length === 0) return <Vacio>{vacio}</Vacio>;
  return (
    <ContenedorTabla>
      <table className="fk-tabla">
        <thead>
          <tr>
            <th data-movil="titulo">{columna}</th>
            <th className="fk-num" data-movil="detalle">
              {cantidad}
            </th>
            <th className="fk-num" data-movil="monto">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id}>
              <td className="font-medium">{f.nombre}</td>
              <td className="fk-num">{f.cantidad}</td>
              <td className="fk-num font-medium">{dinero(f.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ContenedorTabla>
  );
}

function Lista({ filas }: { filas: Array<{ texto: string; icono: (typeof CATEGORIAS)['MOSTRADOR']['icono']; valor: string }> }) {
  return (
    <ul className="divide-y divide-fk-borde">
      {filas.map((f) => (
        <li key={f.texto} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <span className="inline-flex items-center gap-2">
            <f.icono className="h-4 w-4 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />
            {f.texto}
          </span>
          <span className="font-semibold text-fk-fiordo tabular-nums">{dinero(f.valor)}</span>
        </li>
      ))}
    </ul>
  );
}

function ChequesProximos({ titulo, cheques }: { titulo: string; cheques: ChequeResumen[] }) {
  if (!cheques.length) return null;
  return (
    <div className="mt-5">
      <h3 className="fk-etiqueta">{titulo}</h3>
      <ul className="mt-2 divide-y divide-fk-borde text-sm">
        {cheques.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block truncate">
                {c.banco} N° {c.numero}
              </span>
              <span className="block truncate text-xs text-fk-gris-texto">{c.librador ?? c.proveedor ?? ''}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-medium tabular-nums">{dinero(c.importe)}</span>
              {c.vencido ? (
                <Etiqueta tono="pendiente">Desde el {fecha(c.fechaPago)}</Etiqueta>
              ) : (
                <span className="block text-xs text-fk-gris-texto tabular-nums">{fecha(c.fechaPago)}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
