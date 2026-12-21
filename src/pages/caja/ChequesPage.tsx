import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Ban, CircleCheck, Layers, Pencil, Plus, Send, Trash2, Wallet, XCircle } from 'lucide-react';
import { EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import {
  AccionesModal,
  AlertaError,
  Boton,
  BotonCancelar,
  BotonIcono,
  Campo,
  ContenedorTabla,
  EncabezadoPagina,
  Entrada,
  EntradaNumero,
  EtiquetaEstado,
  FiltroPestanas,
  FiltrosPlegables,
  Modal,
  Selector,
  Tarjeta,
  Vacio,
  type OpcionFiltro,
} from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { grupoOpciones, hayParaFiltrar, opcionesConRegistros } from '@/lib/filtros';
import { cuit, dinero, fecha, normalizarBusqueda } from '@/lib/formato';
import { useApi } from '@/lib/useApi';
import { ElegirUno, Grupo } from './ElegirUno';
import { ESTADOS_CHEQUE, ESTADOS_POR_TIPO, TIPOS_CHEQUE, type Cheque, type EstadoCheque, type TipoCheque } from './tipos';

type Filtro = EstadoCheque | 'TODOS';
const MIGAS = [{ texto: 'Caja', a: '/caja' }, { texto: 'Cheques' }];
const OPCIONES: Array<OpcionFiltro<Filtro>> = [
  { id: 'EN_CARTERA', texto: 'En cartera', icono: Wallet },
  { id: 'ENTREGADO', texto: 'Entregados', icono: Send },
  { id: 'DEPOSITADO', texto: 'Depositados', icono: CircleCheck },
  { id: 'RECHAZADO', texto: 'Rechazados', icono: XCircle },
  { id: 'ANULADO', texto: 'Anulados', icono: Ban },
  { id: 'TODOS', texto: 'Todos', icono: Layers },
];

function coincide(c: Cheque, buscado: string): boolean {
  const textos = [c.banco, c.numero, c.librador, c.proveedor?.nombre, fecha(c.fechaPago), dinero(c.importe), String(Number(c.importe))];
  return normalizarBusqueda(textos.filter(Boolean).join(' ')).includes(buscado);
}

/** Cheques y valores: los de terceros que están en la cartera, los que se entregaron y los depositados. */
export function ChequesPage() {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [filtro, setFiltro] = useState<Filtro>('EN_CARTERA');
  const [busqueda, setBusqueda] = useState('');
  const [modal, setModal] = useState<{ cheque?: Cheque } | null>(null);
  const { data, error } = useQuery({ queryKey: ['caja', 'cheques', 'todos'], queryFn: () => pedir<Cheque[]>('/caja/cheques') });
  const eliminar = useMutation({
    meta: { exito: 'Cheque borrado.', error: 'No se pudo borrar el cheque.' },
    mutationFn: (id: string) => pedir(`/caja/cheques/${id}`, 'DELETE'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['caja'] }),
  });

  const todos = data ?? [];
  // Sin cheques en el estado elegido (ej.: la cartera vacía), se muestran todos.
  const { opciones, valor: elegido } = opcionesConRegistros(OPCIONES, 'TODOS', filtro, data, (c, id) => c.estado === id);
  const conBusqueda = hayParaFiltrar(todos.length);
  const buscado = conBusqueda ? normalizarBusqueda(busqueda.trim()) : '';
  const visibles = todos.filter((c) => (elegido === 'TODOS' || c.estado === elegido) && (!buscado || coincide(c, buscado)));

  async function borrar(c: Cheque) {
    const ok = await confirmar({
      titulo: '¿Borrar el cheque?',
      mensaje: `${c.banco} N° ${c.numero} por ${dinero(c.importe)}. No se puede recuperar.`,
      accion: 'Borrar',
      peligro: true,
    });
    if (ok) eliminar.mutate(c.id);
  }

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Cheques"
        tituloEnBarra
        migas={MIGAS}
        acciones={
          todos.length > 0 && (
            <Boton onClick={() => setModal({})}>
              <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden />
              Cargar cheque
            </Boton>
          )
        }
      />

      {error ? (
        <AlertaError error={error} />
      ) : !data ? (
        <EsqueletoTarjeta>
          <EsqueletoTabla columnas={6} numericas={[5]} />
        </EsqueletoTarjeta>
      ) : (
        <Tarjeta
          titulo="Cheques"
          filtros={
            conBusqueda && (
              <FiltrosPlegables
                activos={0}
                grupos={opciones.length ? [grupoOpciones('Estado', opciones, elegido, setFiltro)] : []}
                busqueda={
                  <div className="sm:w-56">
                    <Entrada type="search" placeholder="Buscar" aria-label="Buscar por banco, número, quién lo firmó o importe" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
                  </div>
                }
              >
                <FiltroPestanas etiqueta="Estado" opciones={opciones} valor={elegido} onCambiar={setFiltro} />
              </FiltrosPlegables>
            )
          }
        >
          {todos.length === 0 ? (
            <Vacio accion={<Boton onClick={() => setModal({})}>Cargar cheque</Boton>}>
              Todavía no hay cheques. Los que entran o salen por la caja aparecen solos; acá podés cargar los que ya tenías.
            </Vacio>
          ) : visibles.length === 0 ? (
            <Vacio>No hay cheques con esa búsqueda.</Vacio>
          ) : (
            <ContenedorTabla>
              <table className="fk-tabla">
                <thead>
                  <tr>
                    <th data-movil="meta">Se cobra</th>
                    <th data-movil="titulo">Cheque</th>
                    <th data-movil="detalle">De quién o a quién</th>
                    <th data-movil="estado">Estado</th>
                    <th className="fk-num" data-movil="monto">
                      Importe
                    </th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((c) => (
                    <tr key={c.id}>
                      <td className={`whitespace-nowrap tabular-nums ${c.vencido && c.estado === 'EN_CARTERA' ? 'font-semibold text-fk-pendiente-texto' : ''}`}>{fecha(c.fechaPago)}</td>
                      <td>
                        <span className="font-medium">
                          {c.banco} N° {c.numero}
                        </span>
                        <span className="block text-xs text-fk-gris-texto">{TIPOS_CHEQUE[c.tipo]}</span>
                      </td>
                      <td className="text-sm">
                        {c.librador && <span className="block">{c.librador}</span>}
                        {c.proveedor && <span className="block text-fk-gris-texto">Entregado a {c.proveedor.nombre}</span>}
                      </td>
                      <td>
                        <EtiquetaEstado estado={ESTADOS_CHEQUE[c.estado]} />
                      </td>
                      <td className="fk-num font-medium whitespace-nowrap">{dinero(c.importe)}</td>
                      <td className="py-1">
                        <div className="flex justify-end gap-1">
                          <BotonIcono etiqueta="Editar" icono={Pencil} onClick={() => setModal({ cheque: c })} />
                          {c.movimientos.length === 0 && <BotonIcono etiqueta="Borrar" icono={Trash2} peligro cargando={eliminar.isPending && eliminar.variables === c.id} onClick={() => void borrar(c)} />}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ContenedorTabla>
          )}
        </Tarjeta>
      )}

      {modal && <ChequeModal cheque={modal.cheque} onCerrar={() => setModal(null)} />}
    </div>
  );
}

/** Alta de un cheque suelto, o cambios de datos y estado (depositado, rechazado…). */
function ChequeModal({ cheque, onCerrar }: { cheque?: Cheque; onCerrar: () => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    tipo: cheque?.tipo ?? ('TERCERO' as TipoCheque),
    estado: cheque?.estado ?? ('EN_CARTERA' as EstadoCheque),
    banco: cheque?.banco ?? '',
    numero: cheque?.numero ?? '',
    librador: cheque?.librador ?? '',
    cuitLibrador: cheque?.cuitLibrador ? cuit(cheque.cuitLibrador) : '',
    fechaPago: cheque?.fechaPago ?? '',
    importe: cheque ? String(Number(cheque.importe)) : '',
    observaciones: cheque?.observaciones ?? '',
  });
  const cambiar = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const enCaja = (cheque?.movimientos.length ?? 0) > 0;
  const estados = ESTADOS_POR_TIPO[f.tipo];
  const guardar = useMutation({
    meta: { exito: cheque ? 'Cheque actualizado.' : 'Cheque cargado.', error: 'No se pudo guardar el cheque.' },
    mutationFn: () => {
      const datos = {
        banco: f.banco,
        numero: f.numero,
        librador: f.librador,
        cuitLibrador: f.cuitLibrador,
        fechaPago: f.fechaPago,
        estado: f.estado,
        observaciones: f.observaciones,
        ...(enCaja ? {} : { importe: Number(f.importe).toFixed(2) }),
      };
      return cheque ? pedir(`/caja/cheques/${cheque.id}`, 'PATCH', datos) : pedir('/caja/cheques', 'POST', { ...datos, tipo: f.tipo });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['caja'] });
      onCerrar();
    },
  });
  useCambiosSinGuardar(f, guardar);

  return (
    <Modal abierto titulo={cheque ? 'Editar cheque' : 'Cargar cheque'} onCerrar={() => !guardar.isPending && onCerrar()} ancho="grande">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        {!cheque && (
          <Grupo etiqueta="De quién es">
            <ElegirUno
              etiqueta="De quién es"
              opciones={[
                { id: 'TERCERO' as const, texto: 'De terceros' },
                { id: 'PROPIO' as const, texto: 'Propio' },
              ]}
              valor={f.tipo}
              onCambiar={(v) => setF((x) => ({ ...x, tipo: v, estado: v === 'TERCERO' ? 'EN_CARTERA' : 'ENTREGADO' }))}
            />
          </Grupo>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Banco">
            <Entrada value={f.banco} onChange={(e) => cambiar('banco', e.target.value)} maxLength={80} required />
          </Campo>
          <Campo etiqueta="Número del cheque">
            <Entrada value={f.numero} onChange={(e) => cambiar('numero', e.target.value)} maxLength={40} inputMode="numeric" required />
          </Campo>
          <Campo etiqueta="Importe" ayuda={enCaja ? 'Está en la caja: para cambiarlo, borrá ese movimiento.' : undefined}>
            <EntradaNumero value={f.importe} onValueChange={(v) => cambiar('importe', v)} sinNegativos required mayorACero disabled={enCaja} />
          </Campo>
          <Campo etiqueta="Fecha de pago" ayuda="Desde cuándo se puede cobrar.">
            <Entrada type="date" value={f.fechaPago} onChange={(e) => cambiar('fechaPago', e.target.value)} required />
          </Campo>
          {f.tipo === 'TERCERO' && (
            <>
              <Campo etiqueta="Quién lo firmó">
                <Entrada value={f.librador} onChange={(e) => cambiar('librador', e.target.value)} maxLength={120} />
              </Campo>
              <Campo etiqueta="CUIT de quien lo firmó">
                <Entrada value={f.cuitLibrador} onChange={(e) => cambiar('cuitLibrador', e.target.value)} maxLength={13} inputMode="numeric" />
              </Campo>
            </>
          )}
          <Campo etiqueta="Estado">
            <Selector value={f.estado} onChange={(e) => cambiar('estado', e.target.value as EstadoCheque)}>
              {estados.map((e) => (
                <option key={e} value={e}>
                  {ESTADOS_CHEQUE[e].texto}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Observaciones">
            <Entrada value={f.observaciones} onChange={(e) => cambiar('observaciones', e.target.value)} maxLength={500} />
          </Campo>
        </div>
        <AlertaError error={guardar.error} />
        <AccionesModal>
          <BotonCancelar onClick={onCerrar} disabled={guardar.isPending} />
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}
