import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { HardHat, Truck, Users, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EsqueletoLista } from '@/components/Esqueletos';
import { AlertaError, Entrada, Modal, Vacio } from '@/components/ui';
import { confirmar } from '@/lib/confirmar';
import { hayParaFiltrar } from '@/lib/filtros';
import { dinero, normalizarBusqueda, saldosTexto } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { CuentasProveedores, ProyectoResumen } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

interface Opcion {
  id: string;
  titulo: string;
  detalle?: string;
  valor?: string;
}

/** Lista para elegir con un toque, con buscador si hay varios. */
function ListaParaElegir({ opciones, error, icono: Icono, vacio, ocupado, onElegir }: { opciones?: Opcion[]; error: unknown; icono: LucideIcon; vacio: string; ocupado?: boolean; onElegir: (id: string) => void }) {
  const [busqueda, setBusqueda] = useState('');
  if (error) return <AlertaError error={error} />;
  if (!opciones)
    return (
      <div className="rounded-fk border border-fk-borde px-4">
        <EsqueletoLista filas={4} />
      </div>
    );
  if (opciones.length === 0) return <Vacio>{vacio}</Vacio>;
  const conBusqueda = hayParaFiltrar(opciones.length);
  const q = conBusqueda ? normalizarBusqueda(busqueda.trim()) : '';
  const visibles = q ? opciones.filter((o) => normalizarBusqueda(`${o.titulo} ${o.detalle ?? ''}`).includes(q)) : opciones;
  return (
    <div className="space-y-4">
      {conBusqueda && <Entrada type="search" placeholder="Buscar" aria-label="Buscar por nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} autoFocus />}
      {visibles.length === 0 ? (
        <Vacio>No hay resultados.</Vacio>
      ) : (
        <ul className="max-h-[50vh] divide-y divide-fk-borde overflow-y-auto rounded-fk border border-fk-borde">
          {visibles.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => onElegir(o.id)} disabled={ocupado} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-fk-niebla/50 disabled:opacity-50">
                <Icono className="h-5 w-5 shrink-0 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fk-fiordo">{o.titulo}</span>
                  {o.detalle && <span className="block truncate text-sm text-fk-gris-texto">{o.detalle}</span>}
                </span>
                {o.valor && <span className="text-right text-sm font-semibold tabular-nums">{o.valor}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function useObrasEnCurso() {
  const { pedir } = useApi();
  return useQuery({ queryKey: ['proyectos', 'estado=EN_CURSO'], queryFn: () => pedir<ProyectoResumen[]>('/proyectos?estado=EN_CURSO') });
}

const opcionObra = (p: ProyectoResumen): Opcion => ({ id: p.id, titulo: p.nombre, detalle: p.cliente.razonSocial, valor: dinero(p.saldos.saldo, p.moneda) });

/** Finalizar desde Inicio: se elige la obra y se confirma, sin salir de la pantalla. */
export function FinalizarModal({ onCerrar }: { onCerrar: () => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { etiqueta, etiquetaMin, etiquetaPluralMin } = useEmpresa();
  const { data, error } = useObrasEnCurso();
  const guardar = useMutation({
    meta: { exito: `${etiqueta}: pasó a finalizado.`, error: `No se pudo finalizar: ${etiquetaMin}.` },
    mutationFn: (id: string) => pedir(`/proyectos/${id}`, 'PATCH', { estado: 'FINALIZADO' }),
    onSuccess: (_r, id) => {
      void queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      void queryClient.invalidateQueries({ queryKey: ['proyecto', id] });
      onCerrar();
    },
  });

  async function elegir(id: string) {
    const p = data?.find((x) => x.id === id);
    if (!p) return;
    const ok = await confirmar({
      titulo: `¿Finalizar "${p.nombre}"?`,
      mensaje: Number(p.saldos.saldo) > 0 ? `Todavía falta cobrar ${dinero(p.saldos.saldo, p.moneda)}: la deuda sigue en la cuenta corriente.` : 'No queda nada por cobrar.',
      accion: 'Finalizar',
    });
    if (ok) guardar.mutate(id);
  }

  return (
    <Modal abierto titulo={`Finalizar ${etiquetaMin}`} onCerrar={() => !guardar.isPending && onCerrar()}>
      <ListaParaElegir opciones={data?.map(opcionObra)} error={error} icono={HardHat} vacio={`No hay ${etiquetaPluralMin} en curso.`} ocupado={guardar.isPending} onElegir={(id) => void elegir(id)} />
    </Modal>
  );
}

const LADOS = [
  { id: 'cliente', texto: 'Me pagó un cliente', icono: Users },
  { id: 'proveedor', texto: 'Le pagué a un proveedor', icono: Truck },
] as const;

/** Registrar un pago desde Inicio: se elige de quién o a quién y se abre el formulario en su pantalla. */
export function RegistrarPagoModal({ onCerrar }: { onCerrar: () => void }) {
  const { tiene } = useEmpresa();
  const deCliente = tiene('proyectos');
  const aProveedor = tiene('cuenta-corriente') && tiene('materiales');
  const [lado, setLado] = useState<(typeof LADOS)[number]['id']>(deCliente ? 'cliente' : 'proveedor');
  return (
    <Modal abierto titulo="Registrar pago" onCerrar={onCerrar}>
      <div className="space-y-4">
        {deCliente && aProveedor && (
          <div role="tablist" aria-label="Quién pagó" className="grid gap-2 sm:grid-cols-2">
            {LADOS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="tab"
                aria-selected={lado === l.id}
                onClick={() => setLado(l.id)}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-fk border px-3 py-2 text-sm transition-colors ${
                  lado === l.id ? 'border-fk-fiordo bg-fk-niebla font-semibold text-fk-fiordo' : 'border-fk-borde font-medium text-fk-gris-texto hover:text-fk-grafito'
                }`}
              >
                <l.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                {l.texto}
              </button>
            ))}
          </div>
        )}
        {lado === 'cliente' ? <ObrasParaCobrar /> : <ProveedoresParaPagar />}
      </div>
    </Modal>
  );
}

function ObrasParaCobrar() {
  const navigate = useNavigate();
  const { etiquetaPluralMin } = useEmpresa();
  const { data, error } = useObrasEnCurso();
  return <ListaParaElegir opciones={data?.map(opcionObra)} error={error} icono={HardHat} vacio={`No hay ${etiquetaPluralMin} en curso.`} onElegir={(id) => navigate(`/proyectos/${id}?entrega=1`)} />;
}

function ProveedoresParaPagar() {
  const { pedir } = useApi();
  const navigate = useNavigate();
  const { data, error } = useQuery({ queryKey: ['cuenta-corriente', 'proveedores'], queryFn: () => pedir<CuentasProveedores>('/cuenta-corriente/proveedores') });
  // Primero a los que se les debe.
  const opciones = data?.cuentas
    .map((c) => ({ c, debe: c.saldos.filter((s) => Number(s.saldo) > 0) }))
    .sort((a, b) => Number(b.debe.length > 0) - Number(a.debe.length > 0))
    .map<Opcion>(({ c, debe }) => ({ id: c.proveedorId, titulo: c.nombre, valor: debe.length ? saldosTexto(debe) : undefined }));
  return <ListaParaElegir opciones={opciones} error={error} icono={Truck} vacio="Todavía no cargaste proveedores." onElegir={(id) => navigate(`/cuenta-corriente/proveedores/${id}?pago=1`)} />;
}
