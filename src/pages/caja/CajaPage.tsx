import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, ChartColumn, Moon, Pencil, Sun, Trash2, Wallet } from 'lucide-react';
import { EsqueletoIndicadores, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import { claseBoton } from '@/components/estilos';
import { AlertaError, Boton, BotonIcono, Campo, ContenedorTabla, EncabezadoPagina, Entrada, Tarjeta, Vacio } from '@/components/ui';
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

/**
 * La caja del día: lo que entra y sale en cada turno. El mostrador (perfil empleado) carga y ve solo
 * lo suyo de hoy; la oficina ve todo, puede mirar otros días y tiene el resumen y los cheques.
 */
export function CajaPage() {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { esEmpleado } = useEmpresa();
  const [dia, setDia] = useState(hoy());
  const [turno, setTurno] = useState<Turno>(turnoActual());
  const [modal, setModal] = useState<{ tipo: TipoMovimiento; movimiento?: MovimientoCaja } | null>(null);

  const { data, error } = useQuery({
    queryKey: ['caja', 'dia', esEmpleado ? 'hoy' : dia],
    queryFn: () => pedir<DiaCaja>(esEmpleado ? '/caja/dia' : `/caja/dia?fecha=${dia}`),
  });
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

  const totales = data?.turnos[turno];
  const movimientos = data?.movimientos.filter((m) => m.turno === turno) ?? [];
  const esHoy = data ? data.fecha === data.hoy : true;
  const nombreTurno = TEXTO_TURNO[turno].toLowerCase();

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo={esHoy ? 'Caja del día' : `Caja del ${fecha(dia)}`}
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

      <div className="flex flex-wrap items-end gap-4">
        <ElegirUno etiqueta="Turno" opciones={OPCIONES_TURNO} valor={turno} onCambiar={setTurno} className="max-sm:w-full" />
        {!esEmpleado && (
          <Campo etiqueta="Día" className="w-full sm:w-48">
            <Entrada type="date" value={dia} max={hoy()} onChange={(e) => e.target.value && setDia(e.target.value)} />
          </Campo>
        )}
      </div>

      {error ? (
        <AlertaError error={error} />
      ) : !data || !totales ? (
        <>
          <EsqueletoIndicadores cantidad={3} className="sm:grid-cols-3" />
          <EsqueletoTarjeta>
            <EsqueletoTabla columnas={4} numericas={[2]} />
          </EsqueletoTarjeta>
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Indicador titulo="Entró" valor={dinero(totales.ingresos)} ayuda={`En el turno ${nombreTurno}.`} />
            <Indicador titulo="Salió" valor={dinero(totales.egresos)} ayuda={`En el turno ${nombreTurno}.`} />
            <Indicador titulo="Queda" valor={dinero(totales.saldo)} alerta={Number(totales.saldo) < 0} ayuda={`En efectivo: ${dinero(totales.porMedio.EFECTIVO)}.`} />
          </div>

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

          <Tarjeta titulo={`Turno ${nombreTurno}`}>
            {movimientos.length === 0 ? (
              <Vacio>{data.soloLoMio ? 'Todavía no cargaste nada en este turno.' : 'No hay nada cargado en este turno.'}</Vacio>
            ) : (
              <ContenedorTabla>
                <table className="fk-tabla">
                  <thead>
                    <tr>
                      <th data-movil="titulo">Qué</th>
                      <th data-movil="detalle">Cómo</th>
                      <th className="fk-num" data-movil="monto">
                        Importe
                      </th>
                      {!data.soloLoMio && <th data-movil="meta">Cargó</th>}
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimientos.map((m) => (
                      <Fila key={m.id} m={m} conQuien={!data.soloLoMio} borrando={eliminar.isPending && eliminar.variables === m.id} onEditar={() => setModal({ tipo: m.tipo, movimiento: m })} onBorrar={() => void borrar(m)} />
                    ))}
                  </tbody>
                </table>
              </ContenedorTabla>
            )}
          </Tarjeta>

          <Tarjeta titulo={data.soloLoMio ? 'Lo tuyo de hoy' : 'Todo el día'}>
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <Dato titulo="Entró" valor={dinero(data.total.ingresos)} />
              <Dato titulo="Salió" valor={dinero(data.total.egresos)} />
              <Dato titulo="Queda" valor={dinero(data.total.saldo)} />
              <Dato titulo="En efectivo" valor={dinero(data.total.porMedio.EFECTIVO)} />
            </dl>
          </Tarjeta>
        </>
      )}

      {modal && <MovimientoModal {...modal} fechaDia={data?.fecha ?? dia} turno={turno} onCerrar={() => setModal(null)} />}
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div>
      <dt className="fk-etiqueta">{titulo}</dt>
      <dd className="mt-1 text-base font-semibold text-fk-fiordo tabular-nums">{valor}</dd>
    </div>
  );
}

function Fila({ m, conQuien, borrando, onEditar, onBorrar }: { m: MovimientoCaja; conQuien: boolean; borrando: boolean; onEditar: () => void; onBorrar: () => void }) {
  const categoria = CATEGORIAS[m.categoria];
  const egreso = m.tipo === 'EGRESO';
  const detalle = [m.proveedor?.nombre, m.concepto].filter(Boolean).join(' · ');
  return (
    <tr>
      <td>
        <span className="inline-flex items-center gap-2 font-medium">
          <categoria.icono className="h-4 w-4 shrink-0 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />
          {categoria.texto}
        </span>
        {detalle && <span className="block text-xs text-fk-gris-texto">{detalle}</span>}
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
      {conQuien && <td className="text-sm text-fk-gris-texto">{m.creadoPor?.nombre ?? '—'}</td>}
      <td className="py-1">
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
