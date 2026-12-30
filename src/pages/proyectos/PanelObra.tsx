import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarRange, FileText, HandCoins, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { EsqueletoIndicadores, EsqueletoPagina, EsqueletoTabla, EsqueletoTarjeta, EsqueletoTexto } from '@/components/Esqueletos';
import {
  AlertaError,
  Boton,
  BotonIcono,
  ContenedorTabla,
  EncabezadoPagina,
  Etiqueta,
  EtiquetaEstado,
  MenuAcciones,
  Tarjeta,
  Vacio,
} from '@/components/ui';
import { SIN_AVISO } from '@/lib/cambios';
import { dinero, ESTADOS_HITO, ESTADOS_PROYECTO, estadoHito, fecha, MODOS_IVA } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { ProyectoDetalle } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { Indicador } from '@/pages/cuenta-corriente/CuentaCorrientePage';
import { AdicionalModal, DatosProyectoModal, EntregaModal, PlanModal } from './modalesProyecto';
import { confirmar } from '@/lib/confirmar';

type ModalAbierto =
  | { tipo: 'entrega' }
  | { tipo: 'adicional' }
  | { tipo: 'plan' }
  | { tipo: 'datos' }
  | null;

/**
 * Una obra: acordado, cobrado y lo que falta, con las entregas. A la vista un solo botón (Cobrar); el
 * plan de pagos, los adicionales y los datos van en el menú "⋯". El plan y los adicionales se ven solo si hay. Con `enCuenta`
 * se dibuja dentro de la cuenta corriente de su cliente (sin encabezado de página); si no, es su pantalla.
 */
export function PanelObra({ id, enCuenta = false }: { id: string; enCuenta?: boolean }) {
  const { pedir, verEnPestana } = useApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { etiquetaPlural, etiquetaMin, tiene } = useEmpresa();
  // `?entrega=1` (desde el asistente del Inicio) abre directo el modal de la entrega, con `importe` y `moneda` si los dijo.
  const [params, setParams] = useSearchParams();
  const [entregaInicial] = useState(() => {
    const importe = Number(params.get('importe'));
    return importe > 0 && Number.isFinite(importe) ? { importe: String(importe), moneda: params.get('moneda') === 'USD' ? ('USD' as const) : ('ARS' as const) } : undefined;
  });
  const [modal, setModalEstado] = useState<ModalAbierto>(params.get('entrega') ? { tipo: 'entrega' } : null);
  const setModal = (m: ModalAbierto) => {
    setModalEstado(m);
    if (!m && params.get('entrega')) {
      // Se sacan solo los datos de la entrega: en la cuenta corriente, `obra` queda.
      const resto = new URLSearchParams(params);
      for (const k of ['entrega', 'importe', 'moneda']) resto.delete(k);
      setParams(resto, { replace: true, state: SIN_AVISO });
    }
  };
  const [errorPdf, setErrorPdf] = useState<unknown>(null);
  const { data: p, error } = useQuery({
    queryKey: ['proyecto', id],
    queryFn: () => pedir<ProyectoDetalle>(`/proyectos/${id}`),
  });

  const eliminar = useMutation({
    meta: { exito: `Se eliminó: ${etiquetaMin}.`, error: `No se pudo eliminar: ${etiquetaMin}.` },
    mutationFn: () => pedir(`/proyectos/${id}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      void queryClient.invalidateQueries({ queryKey: ['cuenta-corriente'] });
      navigate(enCuenta && p ? `/cuenta-corriente/${encodeURIComponent(p.clienteId)}` : '/proyectos', { replace: true });
    },
  });

  async function verRecibo(reciboId: string) {
    setErrorPdf(null);
    try {
      await verEnPestana(`/recibos/${reciboId}/pdf`);
    } catch (err) {
      setErrorPdf(err);
    }
  }

  if (error) return <AlertaError error={error} />;
  if (!p && enCuenta)
    return (
      <div className="space-y-6">
        <EsqueletoTexto lineas={2} className="max-w-md" />
        <EsqueletoIndicadores cantidad={3} className="sm:grid-cols-3" />
        <EsqueletoTarjeta>
          <EsqueletoTabla columnas={4} numericas={[3]} filas={3} />
        </EsqueletoTarjeta>
      </div>
    );
  if (!p)
    return (
      <EsqueletoPagina migas={[{ texto: etiquetaPlural, a: '/proyectos' }]} junto acciones={1} indicadores={3}>
        <EsqueletoTarjeta>
          <EsqueletoTabla columnas={4} numericas={[3]} filas={3} />
        </EsqueletoTarjeta>
        <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
          <EsqueletoTarjeta>
            <EsqueletoTabla columnas={3} numericas={[2]} filas={3} />
          </EsqueletoTarjeta>
          <EsqueletoTarjeta>
            <EsqueletoTabla columnas={3} numericas={[2]} filas={3} />
          </EsqueletoTarjeta>
        </div>
      </EsqueletoPagina>
    );
  const $ = (v: string | number) => dinero(v, p.moneda);
  async function pedirEliminar() {
    if (await confirmar({ titulo: `¿Eliminar: ${etiquetaMin}?`, mensaje: 'Se borra con su plan y no se puede recuperar.', accion: 'Eliminar', peligro: true })) eliminar.mutate();
  }
  const s = p.saldos;
  const hayCargos = p.cargos.length > 0 || p.notasCredito.length > 0;
  const sinMovimientos = p.entregas.length === 0 && p.cargos.length === 0 && p.hitos.every((h) => h.editable);
  // El plan se ve solo cuando el acordado está partido en más de un pago.
  const conPlan = p.hitos.length > 1;
  const acciones = (
    <>
      {/* A la vista solo Cobrar; el resto, en el menú "⋯". */}
      <MenuAcciones
        opciones={[
          { texto: p.montoAcordado ? 'Plan de pagos' : 'Cargar acordado', icono: CalendarRange, onClick: () => setModal({ tipo: 'plan' }) },
          { texto: 'Sumar adicional', icono: Plus, onClick: () => setModal({ tipo: 'adicional' }) },
          { texto: 'Editar datos', icono: Pencil, onClick: () => setModal({ tipo: 'datos' }) },
          ...(tiene('materiales')
            ? [{ texto: 'Listado de materiales', icono: Package, onClick: () => navigate(`/materiales/listados/nuevo?proyecto=${p.id}&cliente=${p.clienteId}`) }]
            : []),
          ...(sinMovimientos ? [{ texto: `Eliminar ${etiquetaMin}`, icono: Trash2, peligro: true, onClick: () => void pedirEliminar() }] : []),
        ]}
      />
      {p.estado !== 'CANCELADO' && (
        <Boton onClick={() => setModal({ tipo: 'entrega' })}>
          <HandCoins className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          Cobrar
        </Boton>
      )}
    </>
  );
  // El estado se ve solo si dejó de estar en curso (finalizada o cancelada desde "Editar datos").
  const etiquetaEstado = p.estado !== 'EN_CURSO' ? <EtiquetaEstado estado={ESTADOS_PROYECTO[p.estado]} /> : undefined;
  const datos = [p.ubicacion, p.moneda === 'USD' ? 'Dólares' : 'Pesos', p.montoAcordado ? MODOS_IVA[p.modoIva] : '', p.tipoCambioFijo ? `TC fijo ${dinero(p.tipoCambioFijo)}` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-6">
      {enCuenta ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="fk-subtitulo min-w-0 break-words">{p.nombre}</h2>
              {etiquetaEstado}
            </div>
            <p className="mt-1 text-sm text-fk-gris-texto">{datos}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>button:last-child]:grow">{acciones}</div>
        </div>
      ) : (
        <EncabezadoPagina
          titulo={p.nombre}
          tituloEnBarra
          migas={[{ texto: etiquetaPlural, a: '/proyectos' }, { texto: p.nombre }]}
          junto={etiquetaEstado}
          descripcion={
            <>
              <Link to={`/cuenta-corriente/${p.cliente.id}`} className="font-semibold text-fk-fiordo hover:underline">
                {p.cliente.razonSocial}
              </Link>
              {` · ${datos}`}
            </>
          }
          acciones={acciones}
        />
      )}
      <AlertaError error={errorPdf ?? eliminar.error} />

      {/* Tres números: lo acordado, lo cobrado y lo que falta (con lo vencido en rojo debajo). */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Indicador
          titulo="Acordado"
          valor={s.montoAcordado ? $(s.montoAcordado) : 'Sin acordado'}
          ayuda={ayudaAcordado(s.adicionales, s.ivaFacturado, $)}
        />
        <Indicador titulo="Cobrado" valor={$(s.totalEntregado)} />
        <Indicador
          titulo="Falta cobrar"
          valor={$(s.saldo)}
          ayuda={Number(s.vencido) > 0 ? `${$(s.vencido)} vencido` : undefined}
          ayudaAlerta={Number(s.vencido) > 0}
        />
      </div>

      {conPlan && (
        <Tarjeta titulo="Plan de pagos">
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th>Pago</th>
                  <th data-movil="detalle">Vence</th>
                  <th className="fk-num" data-movil="monto">
                    Importe
                  </th>
                  <th className="fk-num" data-movil="detalle">
                    Falta cobrar
                  </th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {p.hitos.map((h) => (
                  <tr key={h.id}>
                    <td className="font-medium">{h.descripcion}</td>
                    <td className="tabular-nums">{fecha(h.fechaVencimiento)}</td>
                    <td className="fk-num">{$(h.importe)}</td>
                    <td className="fk-num">
                      <span className={h.vencido ? 'font-semibold text-fk-error-texto' : ''}>{$(h.pendiente)}</span>
                    </td>
                    <td>
                      <EtiquetaEstado estado={ESTADOS_HITO[estadoHito(h)]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ContenedorTabla>
        </Tarjeta>
      )}

      <div className={`grid gap-6 xl:items-start ${hayCargos ? 'xl:grid-cols-2' : ''}`}>
        {hayCargos && (
          <Tarjeta titulo="Adicionales y facturas">
            <ContenedorTabla>
              <table className="fk-tabla">
                <thead>
                  <tr>
                    <th>Concepto</th>
                    <th data-movil="meta">Fecha</th>
                    <th className="fk-num" data-movil="monto">
                      Importe
                    </th>
                    <th className="fk-num" data-movil="detalle">
                      Pendiente
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {p.cargos.map((c) => (
                    <tr key={c.id}>
                      <td>
                        {c.comprobanteId ? (
                          <Link to={`/comprobantes/${c.comprobanteId}`} className="font-medium text-fk-fiordo hover:underline">
                            {c.concepto} {c.numero}
                          </Link>
                        ) : (
                          <span className="font-medium">{c.concepto}</span>
                        )}
                        {c.observaciones && <span className="block text-xs text-fk-gris-texto">{c.observaciones}</span>}
                      </td>
                      <td className="tabular-nums">{fecha(c.fecha)}</td>
                      <td className="fk-num">{$(c.importe)}</td>
                      <td className={`fk-num ${c.vencido ? 'font-semibold text-fk-error-texto' : ''}`}>{$(c.pendiente)}</td>
                    </tr>
                  ))}
                  {p.notasCredito.map((n) => (
                    <tr key={n.id}>
                      <td>
                        <Link to={`/comprobantes/${n.comprobanteId}`} className="font-medium text-fk-fiordo hover:underline">
                          {n.concepto} {n.numero}
                        </Link>
                      </td>
                      <td className="tabular-nums">{fecha(n.fecha)}</td>
                      <td className="fk-num">−{$(n.importe)}</td>
                      <td className="fk-num">—</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ContenedorTabla>
          </Tarjeta>
        )}

        <Tarjeta titulo="Entregas">
          {p.entregas.length === 0 ? (
            <Vacio>Todavía no te pagaron nada de esta {etiquetaMin}.</Vacio>
          ) : (
            <ContenedorTabla>
              <table className="fk-tabla">
                <thead>
                  <tr>
                    <th data-movil="meta">Fecha</th>
                    <th data-movil="titulo">Comprobante</th>
                    <th>Detalle</th>
                    <th className="fk-num">Importe</th>
                    <th aria-label="Acciones" />
                  </tr>
                </thead>
                <tbody>
                  {p.entregas.map((e) => (
                    <tr key={e.id} className={e.anulado ? 'text-fk-gris-texto line-through' : ''}>
                      <td className="tabular-nums">{fecha(e.fecha)}</td>
                      <td>
                        {e.reciboId && tiene('recibos') ? (
                          <Link to={`/comprobantes/recibos/${e.reciboId}`} className="font-medium text-fk-fiordo hover:underline">
                            Recibo {e.numero}
                          </Link>
                        ) : (
                          e.reciboId ? `Recibo ${e.numero ?? ''}` : e.concepto
                        )}
                        {e.anulado && (
                          <Etiqueta tono="info" tachado className="ml-2">
                            Anulado
                          </Etiqueta>
                        )}
                      </td>
                      <td className="text-sm text-fk-gris-texto">
                        {e.monedaOrigen && e.importeOrigen ? `${dinero(e.importeOrigen, e.monedaOrigen)} a TC ${dinero(e.tipoCambio ?? 0)}` : ''}
                        {e.observaciones ? `${e.monedaOrigen ? ' · ' : ''}${e.observaciones}` : ''}
                        {Number(e.aCuenta) > 0 && !e.anulado ? ` · ${$(e.aCuenta)} a cuenta` : ''}
                      </td>
                      <td className="fk-num">{$(e.importe)}</td>
                      <td className="text-right">
                        {e.reciboId && tiene('recibos') && <BotonIcono etiqueta="Ver PDF del recibo" icono={FileText} onClick={() => void verRecibo(e.reciboId!)} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ContenedorTabla>
          )}
        </Tarjeta>
      </div>


      {modal?.tipo === 'entrega' && <EntregaModal proyecto={p} inicial={params.get('entrega') ? entregaInicial : undefined} onCerrar={() => setModal(null)} onRecibo={(r) => void verRecibo(r)} />}
      {modal?.tipo === 'adicional' && <AdicionalModal proyecto={p} onCerrar={() => setModal(null)} />}
      {modal?.tipo === 'plan' && <PlanModal proyecto={p} onCerrar={() => setModal(null)} />}
      {modal?.tipo === 'datos' && <DatosProyectoModal proyecto={p} onCerrar={() => setModal(null)} />}
    </div>
  );
}

/** Debajo del acordado: los adicionales y lo facturado, por separado. */
function ayudaAcordado(adicionales: string, ivaFacturado: string, $: (v: string) => string): string | undefined {
  const soloAdicionales = Number(adicionales) - Number(ivaFacturado);
  const partes = [
    ...(soloAdicionales > 0 ? [`${$(soloAdicionales.toFixed(2))} de adicionales`] : []),
    ...(Number(ivaFacturado) > 0 ? [`${$(ivaFacturado)} facturado`] : []),
  ];
  return partes.length ? `Más ${partes.join(' y ')}.` : undefined;
}
