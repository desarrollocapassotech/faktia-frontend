import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, FilePlus, HandCoins, HardHat, Receipt, ScrollText, UserPlus, type LucideIcon } from 'lucide-react';
import { EsqueletoIndicadores, EsqueletoLista, EsqueletoTarjeta } from '@/components/Esqueletos';
import { EncabezadoPagina, Entrada, EtiquetaEstado, Modal, Tarjeta, Vacio } from '@/components/ui';
import { hayParaFiltrar } from '@/lib/filtros';
import { dinero, fecha, saldosTexto, VENCIDO } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { ProyectoResumen, ResumenCc } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { Indicador } from '@/pages/cuenta-corriente/CuentaCorrientePage';

type Atajo = { id: string; titulo: string; icono: LucideIcon; ir: () => void };

const MAX_VENCIDOS = 5;

/**
 * Inicio: lo de todos los días a un clic (botones grandes) y, si la empresa lleva cuenta corriente,
 * cuánto le deben y qué está vencido. Pensado para quien no usa sistemas: pocas cosas y bien grandes.
 */
export function InicioPage() {
  const { pedir } = useApi();
  const navigate = useNavigate();
  const { tiene, etiquetaMin, etiquetaPluralMin } = useEmpresa();
  const [elegirObra, setElegirObra] = useState(false);
  const conCuenta = tiene('cuenta-corriente');

  const resumen = useQuery({
    queryKey: ['cuenta-corriente', 'resumen', 15],
    queryFn: () => pedir<ResumenCc>('/cuenta-corriente/resumen?diasProximos=15'),
    enabled: conCuenta,
  });

  const atajos: Atajo[] = [
    ...(tiene('presupuestos') ? [{ id: 'presupuesto', titulo: 'Nuevo presupuesto', icono: FilePlus, ir: () => navigate('/presupuestos/nuevo') }] : []),
    ...(tiene('proyectos') ? [{ id: 'entrega', titulo: 'Registrar entrega', icono: HandCoins, ir: () => setElegirObra(true) }] : []),
    ...(tiene('comprobantes') ? [{ id: 'factura', titulo: 'Nueva factura', icono: Receipt, ir: () => navigate('/comprobantes/nuevo?tipo=factura') }] : []),
    ...(tiene('recibos') && !tiene('proyectos')
      ? [{ id: 'recibo', titulo: 'Nuevo recibo', icono: ScrollText, ir: () => navigate('/comprobantes/nuevo?tipo=recibo') }]
      : []),
    { id: 'cliente', titulo: 'Nuevo cliente', icono: UserPlus, ir: () => navigate('/clientes/nuevo') },
  ].slice(0, 4);

  const vencidos = resumen.data?.vencidos ?? [];

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Inicio" tituloEnBarra />

      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${atajos.length >= 4 ? 'xl:grid-cols-4' : atajos.length === 3 ? 'xl:grid-cols-3' : ''}`}>
        {atajos.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={a.ir}
            className="group flex min-h-32 flex-col items-center justify-center gap-3 rounded-fk border border-fk-borde bg-fk-blanco px-3 py-5 sm:min-h-36 sm:gap-4 sm:px-4 sm:py-6 text-center transition-all hover:-translate-y-0.5 hover:border-fk-fiordo motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span className="flex h-14 w-14 items-center sm:h-16 sm:w-16 justify-center rounded-full bg-fk-niebla text-fk-fiordo transition-colors group-hover:bg-fk-fiordo group-hover:text-fk-blanco">
              <a.icono className="h-8 w-8" strokeWidth={1.5} aria-hidden />
            </span>
            <span className="text-base leading-tight font-semibold text-fk-fiordo sm:text-lg">{a.titulo}</span>
          </button>
        ))}
      </div>

      {/* Los atajos se ven enseguida; lo de cuenta corriente llega después y mientras tanto queda en esqueleto. */}
      {conCuenta && resumen.isPending && (
        <>
          <EsqueletoIndicadores />
          <EsqueletoTarjeta>
            <EsqueletoLista filas={3} className="-my-2" />
          </EsqueletoTarjeta>
        </>
      )}

      {conCuenta && resumen.data && (
        <div className="fk-aparecer space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Indicador titulo="Te deben" valor={saldosTexto(resumen.data.porCobrar)} />
            <Indicador titulo="Vencido" valor={saldosTexto(resumen.data.vencido)} alerta={vencidos.length > 0} />
          </div>

          {vencidos.length > 0 && (
            <Tarjeta
              titulo="Para cobrar ya"
              acciones={
                <Link to="/cuenta-corriente" className="text-sm font-semibold text-fk-fiordo hover:underline">
                  Ver todo
                </Link>
              }
            >
              <ul className="-my-2 divide-y divide-fk-borde">
                {vencidos.slice(0, MAX_VENCIDOS).map((p) => (
                  <li key={`${p.id}-${p.certificacionId ?? ''}`}>
                    <Link to={`/cuenta-corriente/${p.clienteId}`} className="flex items-center gap-3 py-3 hover:bg-fk-niebla/40">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-fk-fiordo">{p.razonSocial}</span>
                        <span className="block truncate text-sm text-fk-gris-texto">{p.proyecto ?? p.concepto}</span>
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold tabular-nums">{dinero(p.pendiente, p.moneda)}</span>
                        <span className="inline-flex items-center gap-1.5 text-xs text-fk-gris-texto tabular-nums">
                          {fecha(p.fechaVencimiento)} <EtiquetaEstado estado={VENCIDO} />
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
        </div>
      )}

      {elegirObra && <ElegirObraModal etiquetaMin={etiquetaMin} etiquetaPluralMin={etiquetaPluralMin} onCerrar={() => setElegirObra(false)} />}
    </div>
  );
}

/** Registrar entrega desde Inicio: un clic en la obra abre su pantalla con el modal de la entrega. */
function ElegirObraModal({ etiquetaMin, etiquetaPluralMin, onCerrar }: { etiquetaMin: string; etiquetaPluralMin: string; onCerrar: () => void }) {
  const { pedir } = useApi();
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState('');
  const todos = useQuery({ queryKey: ['proyectos', 'estado=EN_CURSO'], queryFn: () => pedir<ProyectoResumen[]>('/proyectos?estado=EN_CURSO') });
  const conBusqueda = hayParaFiltrar(todos.data?.length);
  const q = useDeferredValue(busqueda.trim());
  const { data } = useQuery({
    queryKey: ['proyectos', `estado=EN_CURSO${q ? `&q=${q}` : ''}`],
    queryFn: () => pedir<ProyectoResumen[]>(`/proyectos?${new URLSearchParams({ estado: 'EN_CURSO', ...(q ? { q } : {}) })}`),
  });

  return (
    <Modal abierto titulo={`¿De qué ${etiquetaMin}?`} onCerrar={onCerrar}>
      <div className="space-y-4">
        {conBusqueda && <Entrada type="search" placeholder="Buscar" aria-label={`Buscar ${etiquetaMin} o cliente`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} autoFocus />}
        {!data ? (
          <div className="rounded-fk border border-fk-borde px-4">
            <EsqueletoLista filas={4} />
          </div>
        ) : data.length === 0 ? (
          <Vacio>{q ? 'No hay resultados.' : `No hay ${etiquetaPluralMin} en curso.`}</Vacio>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-fk-borde overflow-y-auto rounded-fk border border-fk-borde">
            {data.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/proyectos/${p.id}?entrega=1`)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-fk-niebla/50"
                >
                  <HardHat className="h-5 w-5 shrink-0 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-fk-fiordo">{p.nombre}</span>
                    <span className="block truncate text-sm text-fk-gris-texto">{p.cliente.razonSocial}</span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{dinero(p.saldos.saldo, p.moneda)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
