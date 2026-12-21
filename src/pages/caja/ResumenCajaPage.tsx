import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { CalendarDays, CalendarRange, CalendarCheck, History } from 'lucide-react';
import { EsqueletoIndicadores, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AlertaError, Campo, ContenedorTabla, EncabezadoPagina, Entrada, Etiqueta, Tarjeta, Vacio } from '@/components/ui';
import { dinero, fecha, hoy } from '@/lib/formato';
import { useApi } from '@/lib/useApi';
import { Indicador } from '../cuenta-corriente/CuentaCorrientePage';
import { ElegirUno } from './ElegirUno';
import { CATEGORIAS, CATEGORIAS_EGRESO, CATEGORIAS_INGRESO, TEXTO_TURNO, TURNOS, type ChequeResumen, type ResumenCaja } from './tipos';

type Periodo = 'HOY' | 'SEMANA' | 'MES' | 'MES_PASADO' | 'OTRO';
const MIGAS = [{ texto: 'Caja', a: '/caja' }, { texto: 'Resumen' }];

const OPCIONES_PERIODO = [
  { id: 'HOY' as const, texto: 'Hoy', icono: CalendarCheck },
  { id: 'SEMANA' as const, texto: 'Esta semana', icono: CalendarDays },
  { id: 'MES' as const, texto: 'Este mes', icono: CalendarRange },
  { id: 'MES_PASADO' as const, texto: 'Mes pasado', icono: History },
  { id: 'OTRO' as const, texto: 'Otro', icono: CalendarRange },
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
  const { pedir } = useApi();
  const [periodo, setPeriodo] = useState<Periodo>('MES');
  const [otro, setOtro] = useState(() => rango('MES'));
  const { desde, hasta } = periodo === 'OTRO' ? otro : rango(periodo);
  const { data, error } = useQuery({
    queryKey: ['caja', 'resumen', desde, hasta],
    queryFn: () => pedir<ResumenCaja>(`/caja/resumen?desde=${desde}&hasta=${hasta}`),
    enabled: Boolean(desde && hasta && desde <= hasta),
  });

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Resumen de caja" tituloEnBarra migas={MIGAS} />

      <div className="space-y-4">
        <ElegirUno etiqueta="Período" opciones={OPCIONES_PERIODO} valor={periodo} onCambiar={setPeriodo} />
        {periodo === 'OTRO' && (
          <div className="grid gap-4 sm:max-w-md sm:grid-cols-2">
            <Campo etiqueta="Desde">
              <Entrada type="date" value={otro.desde} max={otro.hasta} onChange={(e) => e.target.value && setOtro((x) => ({ ...x, desde: e.target.value }))} />
            </Campo>
            <Campo etiqueta="Hasta">
              <Entrada type="date" value={otro.hasta} min={otro.desde} max={hoy()} onChange={(e) => e.target.value && setOtro((x) => ({ ...x, hasta: e.target.value }))} />
            </Campo>
          </div>
        )}
      </div>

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

      <Tarjeta titulo="Pagos a proveedores">
        {r.pagosPorProveedor.length === 0 ? (
          <Vacio>No hubo pagos a proveedores en este período.</Vacio>
        ) : (
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th data-movil="titulo">Proveedor</th>
                  <th className="fk-num" data-movil="detalle">
                    Pagos
                  </th>
                  <th className="fk-num" data-movil="monto">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.pagosPorProveedor.map((p) => (
                  <tr key={p.proveedorId}>
                    <td className="font-medium">{p.nombre}</td>
                    <td className="fk-num">{p.cantidad}</td>
                    <td className="fk-num font-medium">{dinero(p.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ContenedorTabla>
        )}
      </Tarjeta>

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
                    {TEXTO_TURNO.MANANA}
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    {TEXTO_TURNO.TARDE}
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Entró
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Salió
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
                    <td className="fk-num whitespace-nowrap">{dinero(Number(d.porTurno.MANANA.ingresos) - Number(d.porTurno.MANANA.egresos))}</td>
                    <td className="fk-num whitespace-nowrap">{dinero(Number(d.porTurno.TARDE.ingresos) - Number(d.porTurno.TARDE.egresos))}</td>
                    <td className="fk-num whitespace-nowrap">{dinero(d.ingresos)}</td>
                    <td className="fk-num whitespace-nowrap">{dinero(d.egresos)}</td>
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
