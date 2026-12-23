import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, ChartColumn, Moon, Pencil, Sun, SunMoon, Trash2, Wallet } from 'lucide-react';
import { EsqueletoIndicadores, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import { claseBoton } from '@/components/estilos';
import { AlertaError, Boton, BotonIcono, ContenedorTabla, EncabezadoPagina, Entrada, Tarjeta, Vacio } from '@/components/ui';
import { confirmar } from '@/lib/confirmar';
import { dinero, fecha, hoy } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import { useApi } from '@/lib/useApi';
import { Indicador } from '../cuenta-corriente/CuentaCorrientePage';
import { ElegirUno } from './ElegirUno';
import { MovimientoModal } from './MovimientoModal';
import { CATEGORIAS, MEDIOS, TEXTO_TURNO, turnoActual, type DiaCaja, type MovimientoCaja, type TipoMovimiento, type Turno } from './tipos';

const OPCIONES_TURNO = [
  { id: 'MANANA' as const, texto: 'Mañana', icono: Sun },
  { id: 'TARDE' as const, texto: 'Tarde', icono: Moon },
];
/** La oficina mira el día entero o un turno. */
type Vista = Turno | 'DIA';
const OPCIONES_VISTA = [{ id: 'DIA' as const, texto: 'Todo el día', icono: SunMoon }, ...OPCIONES_TURNO];

/**
 * La caja del día: lo que entra y sale en cada turno. El mostrador (perfil empleado) carga y ve solo
 * lo suyo de hoy; la oficina ve todo, puede mirar otros días y tiene el resumen y los cheques.
 */
export function CajaPage() {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { esEmpleado } = useEmpresa();
  const [dia, setDia] = useState(hoy());
  const [vistaElegida, setVista] = useState<Vista>('DIA');
  const [modal, setModal] = useState<{ tipo: TipoMovimiento; movimiento?: MovimientoCaja } | null>(null);

  const { data, error } = useQuery({
    queryKey: ['caja', 'dia', esEmpleado ? 'hoy' : dia],
    queryFn: () => pedir<DiaCaja>(esEmpleado ? '/caja/dia' : `/caja/dia?fecha=${dia}`),
    // El mostrador no elige el turno: se refresca cada minuto para pasar solo a la tarde.
    refetchInterval: esEmpleado ? 60_000 : false,
  });
  // El empleado siempre está en el turno de la hora; la oficina mira el día entero o elige un turno.
  const vista: Vista = esEmpleado ? (data?.turnoActual ?? turnoActual()) : vistaElegida;
  const diaEntero = vista === 'DIA';
  // Lo que se carga mirando el día entero arranca en el turno de la hora (se puede cambiar en el modal).
  const turno: Turno = vista === 'DIA' ? turnoActual() : vista;
  const eliminar = useMutation({
    meta: { exito: 'Movimiento borrado.', error: 'No se pudo borrar el movimiento.' },
    mutationFn: (id: string) => pedir(`/caja/movimientos/${id}`, 'DELETE'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['caja'] }),
  });

  async function borrar(m: MovimientoCaja) {
    const ok = await confirmar({
      titulo: m.tipo === 'INGRESO' ? '¿Borrar el ingreso?' : '¿Borrar el egreso?',
      mensaje: `${CATEGORIAS[m.categoria].texto} por ${dinero(m.importe)}.${m.cheque ? ' El cheque se deshace con él.' : ''} No se puede recuperar.`,
      accion: 'Borrar',
      peligro: true,
    });
    if (ok) eliminar.mutate(m.id);
  }

  // El mostrador no recibe totales: ve solo la lista de lo que cargó.
  const totales = diaEntero ? data?.total : data?.turnos?.[turno];
  const movimientos = data?.movimientos.filter((m) => diaEntero || m.turno === turno) ?? [];
  const esHoy = data ? data.fecha === data.hoy : true;
  const nombreTurno = TEXTO_TURNO[turno].toLowerCase();
  const enQue = diaEntero ? 'en el día' : `a la ${nombreTurno}`;

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={esHoy ? 'Caja del día' : `Caja del ${fecha(dia)}`}
        junto={
          esEmpleado ? (
            <TurnoAutomatico turno={turno} />
          ) : (
            // La oficina elige turno y día ahí mismo, al lado del título.
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              <ElegirUno etiqueta="Turno" opciones={OPCIONES_VISTA} valor={vista} onCambiar={setVista} className="max-sm:w-full" />
              <Entrada type="date" aria-label="Día" value={dia} max={hoy()} onChange={(e) => e.target.value && setDia(e.target.value)} className="w-full sm:w-44" />
            </div>
          )
        }
        acciones={
          !esEmpleado && (
            <>
              <Link to="/caja/resumen" className={claseBoton('terciario')}>
                <ChartColumn className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Resumen
              </Link>
              <Link to="/caja/cheques" className={claseBoton('terciario')}>
                <Wallet className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Cheques
              </Link>
            </>
          )
        }
      />

      {error ? (
        <AlertaError error={error} />
      ) : !data ? (
        <>
          {!esEmpleado && <EsqueletoIndicadores cantidad={3} className="sm:grid-cols-3" />}
          <EsqueletoTarjeta>
            <EsqueletoTabla columnas={4} numericas={[2]} />
          </EsqueletoTarjeta>
        </>
      ) : (
        <>
          {/* Lo del turno, con el total del día debajo (una sola fila de números, sin repetirlos más abajo). */}
          {totales && data.total && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Indicador titulo={`Entró ${enQue}`} valor={dinero(totales.ingresos)} ayuda={diaEntero ? undefined : `En todo el día: ${dinero(data.total.ingresos)}.`} />
              <Indicador titulo={`Salió ${enQue}`} valor={dinero(totales.egresos)} ayuda={diaEntero ? undefined : `En todo el día: ${dinero(data.total.egresos)}.`} />
              <Indicador
                titulo="Queda"
                valor={dinero(totales.saldo)}
                alerta={Number(totales.saldo) < 0}
                ayuda={`En efectivo: ${dinero(totales.porMedio.EFECTIVO)}.${diaEntero ? '' : ` En todo el día: ${dinero(data.total.saldo)}.`}`}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Boton className="min-h-14 text-base" onClick={() => setModal({ tipo: 'INGRESO' })}>
              <ArrowDownLeft className="h-5 w-5" strokeWidth={2} aria-hidden />
              Cargar ingreso
            </Boton>
            <Boton variante="secundario" className="min-h-14 text-base" onClick={() => setModal({ tipo: 'EGRESO' })}>
              <ArrowUpRight className="h-5 w-5" strokeWidth={2} aria-hidden />
              Cargar egreso
            </Boton>
          </div>

          <Tarjeta titulo={diaEntero ? 'Todo el día' : `Turno ${nombreTurno}`}>
            {movimientos.length === 0 ? (
              <Vacio>{data.soloLoMio ? 'Todavía no cargaste nada en este turno.' : diaEntero ? 'No hay nada cargado en el día.' : 'No hay nada cargado en este turno.'}</Vacio>
            ) : (
              <ContenedorTabla>
                <table className="fk-tabla">
                  <thead>
                    <tr>
                      <th data-movil="titulo">Detalle</th>
                      <th data-movil="detalle">Medio de pago</th>
                      <th className="fk-num" data-movil="monto">
                        Importe
                      </th>
                      {diaEntero && <th>Turno</th>}
                      {!data.soloLoMio && <th data-movil="meta">Cargó</th>}
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimientos.map((m) => (
                      <Fila key={m.id} m={m} conTurno={diaEntero} conQuien={!data.soloLoMio} borrando={eliminar.isPending && eliminar.variables === m.id} onEditar={() => setModal({ tipo: m.tipo, movimiento: m })} onBorrar={() => void borrar(m)} />
                    ))}
                  </tbody>
                </table>
              </ContenedorTabla>
            )}
          </Tarjeta>

        </>
      )}

      {modal && <MovimientoModal {...modal} fechaDia={data?.fecha ?? dia} turno={turno} onCerrar={() => setModal(null)} />}
    </div>
  );
}

/** El turno del mostrador: no se elige, sale de la hora. */
function TurnoAutomatico({ turno }: { turno: Turno }) {
  const opcion = OPCIONES_TURNO.find((o) => o.id === turno)!;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-fk-badge border border-fk-borde bg-fk-blanco px-3 py-1 text-sm">
      <opcion.icono className="h-4 w-4 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />
      <span className="font-semibold text-fk-fiordo">Turno {opcion.texto.toLowerCase()}</span>
      <span className="text-fk-gris-texto">· según la hora</span>
    </span>
  );
}

function Fila({ m, conTurno, conQuien, borrando, onEditar, onBorrar }: { m: MovimientoCaja; conTurno: boolean; conQuien: boolean; borrando: boolean; onEditar: () => void; onBorrar: () => void }) {
  const categoria = CATEGORIAS[m.categoria];
  const egreso = m.tipo === 'EGRESO';
  const detalle = [m.proveedor?.nombre, m.cliente?.nombre, m.concepto].filter(Boolean).join(' · ');
  return (
    <tr>
      {/* Primero el detalle (lo que se busca con la vista); al lado, chiquita, la categoría. */}
      <td>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-medium">{detalle || categoria.texto}</span>
          {detalle && (
            <span className="inline-flex items-center gap-1 text-xs text-fk-gris-texto">
              <categoria.icono className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
              {categoria.texto}
            </span>
          )}
        </span>
      </td>
      <td>
        {MEDIOS[m.medio]}
        {m.cheque && (
          <span className="block text-xs text-fk-gris-texto tabular-nums">
            {m.cheque.banco} N° {m.cheque.numero} · {fecha(m.cheque.fechaPago)}
          </span>
        )}
      </td>
      <td className={`fk-num font-medium whitespace-nowrap ${egreso ? 'text-fk-error-texto' : ''}`}>{egreso ? `-${dinero(m.importe)}` : dinero(m.importe)}</td>
      {conTurno && <td className="text-sm text-fk-gris-texto">{TEXTO_TURNO[m.turno]}</td>}
      {conQuien && <td className="text-sm text-fk-gris-texto">{m.creadoPor?.nombre ?? '—'}</td>}
      <td>
        {m.puedeEditar && (
          <div className="flex justify-end gap-1">
            <BotonIcono etiqueta="Editar" icono={Pencil} onClick={onEditar} />
            <BotonIcono etiqueta="Borrar" icono={Trash2} peligro cargando={borrando} onClick={onBorrar} />
          </div>
        )}
      </td>
    </tr>
  );
}
