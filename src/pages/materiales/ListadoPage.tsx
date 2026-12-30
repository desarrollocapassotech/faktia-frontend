import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Copy, FileText, Image as IconoImagen, Plus, RefreshCw, Trash2, Truck, Users } from 'lucide-react';
import { EsqueletoCampos, EsqueletoPagina, EsqueletoTabla, EsqueletoTarjeta, EsqueletoTexto } from '@/components/Esqueletos';
import { BarraAcciones, AlertaError, Aviso, Boton, BotonIcono, Campo, EncabezadoPagina, Entrada, EntradaNumero, SelectorBuscable, Tarjeta } from '@/components/ui';
import { claseInput } from '@/components/ui';
import { useAnimarMovimiento } from '@/lib/animarMovimiento';
import { SIN_AVISO, useCambiosSinGuardar } from '@/lib/cambios';
import { dinero, hoy } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { ListadoMateriales, Material, Moneda, PreciosListado, PresupuestoResumen, ProyectoResumen } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { confirmar } from '@/lib/confirmar';
import { SelectorCliente } from '../clientes/SelectorCliente';
import { SelectorProveedor } from '../proveedores/SelectorProveedor';
import { SelectorProyecto } from '../proyectos/SelectorProyecto';
import { MaterialModal } from './MaterialModal';
import { SelectorUnidad } from './SelectorUnidad';

interface RenglonForm {
  clave: string;
  renglonId?: string;
  materialId: string;
  /** Escrito a mano, sin estar en el catálogo. */
  aMano?: boolean;
  nombre: string;
  unidad: string;
  cantidad: string;
  /** Precios copiados (los del renglón guardado) o los del catálogo si es nuevo. */
  precioCosto: string | null;
  monedaCosto: Moneda | null;
  precioVenta: string | null;
  monedaVenta: Moneda | null;
}

const A_MANO = 'a-mano';

/** Para quién es el listado: el cálculo que ve el cliente o el pedido a un proveedor. */
type Para = 'CLIENTE' | 'PROVEEDOR';
const PARA = [
  { id: 'CLIENTE', texto: 'Un cliente', icono: Users },
  { id: 'PROVEEDOR', texto: 'Un proveedor', icono: Truck },
] as const;

/** Un listado sin cliente ni proveedor y que no muestra precios de venta es un pedido. */
const paraDe = (l: ListadoMateriales): Para => (l.proveedor ? 'PROVEEDOR' : l.cliente || l.precios === 'VENTA' ? 'CLIENTE' : 'PROVEEDOR');

/** Sin cantidad es 1, como en un presupuesto. */
const cantidadDe = (r: RenglonForm) => (r.cantidad === '' ? 1 : Number(r.cantidad) || 0);
const precioParaEnviar = (cual: 'Costo' | 'Venta', precio: string | null, moneda: Moneda | null) =>
  precio ? { [`precio${cual}`]: Number(precio).toFixed(2), [`moneda${cual}`]: moneda ?? 'ARS' } : { [`precio${cual}`]: null };

/**
 * Renglones de un listado guardado, con los precios que se usan: el de costo solo si el PDF lo muestra, y
 * el de venta, salvo que sea para el cliente y haya quedado sin precios. Así al abrirlo no aparecen
 * importes que no estaban en el PDF.
 */
const renglonesDe = (l: ListadoMateriales): RenglonForm[] => {
  const conCosto = l.precios === 'COSTO';
  const conVenta = l.precios !== 'NINGUNO' || paraDe(l) === 'PROVEEDOR';
  return l.renglones.map((r) => ({
    clave: r.id,
    renglonId: r.id,
    materialId: r.materialId ?? '',
    aMano: !r.materialId,
    nombre: r.nombre,
    unidad: r.unidad,
    cantidad: r.cantidad,
    precioCosto: conCosto ? r.precioCosto : null,
    monedaCosto: r.monedaCosto,
    precioVenta: conVenta ? r.precioVenta : null,
    monedaVenta: r.monedaVenta,
  }));
};

let n = 0;
const vacio = (): RenglonForm => ({ clave: `r${++n}`, materialId: '', nombre: '', unidad: '', cantidad: '', precioCosto: null, monedaCosto: null, precioVenta: null, monedaVenta: null });

/** Alta y edición de un listado de materiales (pedido al proveedor o cálculo para el cliente). */
export function ListadoPage() {
  const { id } = useParams();
  const { pedir } = useApi();
  const existente = useQuery({ queryKey: ['listado', id], queryFn: () => pedir<ListadoMateriales>(`/listados-materiales/${id}`), enabled: Boolean(id) });
  if (existente.error) return <AlertaError error={existente.error} />;
  if (id && !existente.data)
    return (
      <EsqueletoPagina migas={[{ texto: 'Materiales', a: '/materiales' }]} acciones={2}>
        <EsqueletoTarjeta titulo={false}>
          <EsqueletoCampos campos={4} />
        </EsqueletoTarjeta>
        <EsqueletoTarjeta titulo={false}>
          <EsqueletoTabla columnas={5} numericas={[2, 3, 4]} filas={4} />
        </EsqueletoTarjeta>
        <EsqueletoTarjeta titulo={false}>
          <EsqueletoTexto lineas={2} />
        </EsqueletoTarjeta>
      </EsqueletoPagina>
    );
  return <Formulario key={existente.data ? `${existente.data.id}-${existente.dataUpdatedAt}` : 'nuevo'} listado={existente.data} />;
}

function Formulario({ listado }: { listado?: ListadoMateriales }) {
  const { pedir, verEnPestana } = useApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const { etiqueta, tiene } = useEmpresa();
  const materiales = useQuery({ queryKey: ['materiales', ''], queryFn: () => pedir<Material[]>('/materiales') });
  const presupuestos = useQuery({ queryKey: ['presupuestos', 'todos'], queryFn: () => pedir<PresupuestoResumen[]>('/presupuestos'), enabled: tiene('presupuestos') });
  // Todas, para saber de qué cliente es cada una.
  const proyectos = useQuery({ queryKey: ['proyectos', ''], queryFn: () => pedir<ProyectoResumen[]>('/proyectos'), enabled: tiene('proyectos') });

  const [titulo, setTitulo] = useState(listado?.titulo ?? 'Cálculo aproximado de materiales');
  const [fecha, setFecha] = useState(listado?.fecha ?? hoy());
  const [proyectoId, setProyectoId] = useState(listado?.proyecto?.id ?? params.get('proyecto') ?? '');
  const [presupuestoId, setPresupuestoId] = useState(listado?.presupuesto?.id ?? '');
  const [proveedorId, setProveedorId] = useState(listado?.proveedor?.id ?? '');
  const [clienteId, setClienteId] = useState(listado ? (listado.cliente?.id ?? '') : (params.get('cliente') ?? ''));
  const [para, setPara] = useState<Para>(listado ? paraDe(listado) : 'CLIENTE');
  const [destino, setDestino] = useState(listado?.destino ?? '');
  const [observaciones, setObservaciones] = useState(listado?.observaciones ?? '');
  const [fotosEnPdf, setFotosEnPdf] = useState(listado?.fotosEnPdf ?? true);
  const [renglones, setRenglones] = useState<RenglonForm[]>(listado ? renglonesDe(listado) : [vacio()]);
  // Alta de un material desde un renglón: cuál y qué se venía buscando.
  const [alta, setAlta] = useState<{ clave: string; nombre: string } | null>(null);
  const [errorPdf, setErrorPdf] = useState<unknown>(null);

  /** Solo cuenta si es para un cliente: filtra sus obras y presupuestos. */
  const clienteDelListado = para === 'CLIENTE' ? clienteId : '';
  const clienteDeObra = (obra: string) => proyectos.data?.find((p) => p.id === obra)?.clienteId;
  const clienteDePresupuesto = (presupuesto: string) => presupuestos.data?.find((p) => p.id === presupuesto)?.cliente.id;
  function elegirCliente(elegido: string) {
    setClienteId(elegido);
    if (!elegido) return;
    const deOtro = (dueno: string | undefined) => dueno !== undefined && dueno !== elegido;
    if (deOtro(clienteDeObra(proyectoId))) setProyectoId('');
    if (deOtro(clienteDePresupuesto(presupuestoId))) setPresupuestoId('');
  }
  /** La obra o el presupuesto ya dicen de qué cliente es. */
  function completarCliente(dueno: string | undefined) {
    if (dueno && !clienteId) setClienteId(dueno);
  }
  /** La obra que nació de un presupuesto ya dice cuál es, y al revés. */
  const presupuestoDeObra = (obra: string) => (obra ? presupuestos.data?.find((p) => p.proyectoId === obra)?.id : undefined);
  const obraDePresupuesto = (presupuesto: string) => presupuestos.data?.find((p) => p.id === presupuesto)?.proyectoId ?? undefined;
  // Al abrir un listado nuevo desde una obra, el presupuesto llega cuando terminan de cargar.
  const [presupuestoCompletado, setPresupuestoCompletado] = useState(Boolean(listado));
  if (!presupuestoCompletado && presupuestos.data) {
    setPresupuestoCompletado(true);
    const deLaObra = presupuestoDeObra(proyectoId);
    if (deLaObra && !presupuestoId) setPresupuestoId(deLaObra);
  }

  const porId = useMemo(() => new Map((materiales.data ?? []).map((m) => [m.id, m])), [materiales.data]);
  function elegirMaterial(clave: string, elegido: string, creado?: Material) {
    const aMano = elegido === A_MANO;
    const materialId = aMano ? '' : elegido;
    const m = creado ?? porId.get(materialId);
    setRenglones((rs) =>
      rs.map((r) =>
        r.clave === clave
          ? {
              ...r,
              materialId,
              aMano,
              renglonId: undefined,
              nombre: m?.nombre ?? (aMano ? r.nombre : ''),
              unidad: m?.unidad ?? (aMano ? r.unidad : ''),
              // El costo nunca se completa solo: en un pedido al proveedor sale únicamente lo que se escribe.
              precioCosto: null,
              monedaCosto: m?.monedaCosto ?? null,
              precioVenta: m?.precioVenta ?? null,
              monedaVenta: m?.precioVenta ? m.monedaVenta : null,
            }
          : r,
      ),
    );
  }
  const cambiar = (clave: string, campo: keyof RenglonForm, valor: string) => setRenglones((rs) => rs.map((r) => (r.clave === clave ? { ...r, [campo]: valor } : r)));
  const animar = useAnimarMovimiento();
  const mover = (i: number, d: -1 | 1) => {
    animar.capturar();
    setRenglones((xs) => {
      const c = [...xs];
      const [x] = c.splice(i, 1);
      c.splice(i + d, 0, x);
      return c;
    });
  };

  // Para el cliente van los precios de venta; en un pedido, los que se escriban. Un listado guardado con otra
  // combinación, de cuando se elegía a mano, la conserva mientras no se cambie para quién es.
  const guardados = listado && listado.precios !== 'NINGUNO' && para === paraDe(listado) ? listado.precios : null;
  const deVenta = guardados ? guardados === 'VENTA' : para === 'CLIENTE';
  const precioDe = (r: RenglonForm) => (deVenta ? { p: r.precioVenta, m: r.monedaVenta ?? 'ARS' } : { p: r.precioCosto, m: r.monedaCosto ?? 'ARS' });
  const cambiarPrecio = (clave: string, v: string) =>
    setRenglones((rs) =>
      rs.map((r) => (r.clave !== clave ? r : deVenta ? { ...r, precioVenta: v || null, monedaVenta: r.monedaVenta ?? 'ARS' } : { ...r, precioCosto: v || null, monedaCosto: r.monedaCosto ?? 'ARS' })),
    );
  const subtotalDe = (r: RenglonForm) => Math.round(cantidadDe(r) * Number(precioDe(r).p) * 100) / 100;
  const cargados = renglones.filter((r) => r.materialId || r.nombre.trim());
  /** El tilde de las fotos se ve solo si algún material del listado tiene foto. */
  const hayFotos = cargados.some((r) => porId.get(r.materialId)?.fotoActualizada);
  // El PDF muestra lo que está escrito: sin ningún importe, sale sin precios.
  const precios: PreciosListado = !cargados.some((r) => precioDe(r).p) ? 'NINGUNO' : deVenta ? 'VENTA' : 'COSTO';
  /** Lo que lleva el presupuesto elegido, según las recetas de sus ítems frecuentes. */
  const deRecetas = useQuery({
    queryKey: ['presupuesto', presupuestoId, 'materiales'],
    queryFn: () => pedir<Array<{ materialId: string; cantidad: string }>>(`/presupuestos/${presupuestoId}/materiales`),
    enabled: Boolean(presupuestoId) && tiene('presupuestos'),
  });
  const renglonesDeRecetas = (): RenglonForm[] =>
    (deRecetas.data ?? []).flatMap((x) => {
      const m = porId.get(x.materialId);
      if (!m) return [];
      return [{ ...vacio(), materialId: m.id, nombre: m.nombre, unidad: m.unidad, cantidad: x.cantidad, monedaCosto: m.monedaCosto ?? null, precioVenta: m.precioVenta ?? null, monedaVenta: m.precioVenta ? m.monedaVenta : null }];
    });
  // Un listado nuevo sin nada cargado se completa solo con lo que lleva el presupuesto.
  const [recetaAplicada, setRecetaAplicada] = useState(listado?.presupuesto?.id ?? '');
  const [completadoSolo, setCompletadoSolo] = useState(false);
  if (!listado && presupuestoId && presupuestoId !== recetaAplicada && deRecetas.data && materiales.data && cargados.length === 0) {
    setRecetaAplicada(presupuestoId);
    const nuevos = renglonesDeRecetas();
    if (nuevos.length) {
      setRenglones(nuevos);
      setCompletadoSolo(true);
    }
  }
  const paraTraer = presupuestoId !== recetaAplicada ? renglonesDeRecetas() : [];
  async function traerDelPresupuesto() {
    if (cargados.length && !(await confirmar({ titulo: '¿Cargar los materiales del presupuesto?', mensaje: 'Los renglones que cargaste se cambian por los materiales que lleva el presupuesto.', accion: 'Cargar' }))) return;
    setRecetaAplicada(presupuestoId);
    setRenglones(paraTraer);
    setCompletadoSolo(true);
  }
  // Como en un presupuesto: no se agrega otro mientras alguno no diga qué es.
  const hayIncompletos = renglones.some((r) => !r.materialId && !r.nombre.trim());
  const totales = useMemo(() => {
    const t = new Map<Moneda, number>();
    for (const r of renglones) {
      const x = precioDe(r);
      if (x.p) t.set(x.m, (t.get(x.m) ?? 0) + subtotalDe(r));
    }
    return [...t.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renglones, deVenta]);

  const body = () => ({
    titulo: titulo.trim(),
    fecha,
    proyectoId: proyectoId || null,
    presupuestoId: presupuestoId || null,
    clienteId: (para === 'CLIENTE' && clienteId) || null,
    proveedorId: (para === 'PROVEEDOR' && proveedorId) || null,
    destino: destino.trim() || null,
    observaciones: observaciones.trim() || null,
    precios,
    fotosEnPdf,
    renglones: cargados.map((r) => ({
      ...(r.renglonId ? { renglonId: r.renglonId } : {}),
      cantidad: String(cantidadDe(r)),
      ...(r.materialId ? { materialId: r.materialId } : {}),
      nombre: r.nombre.trim() || undefined,
      unidad: r.unidad.trim() || 'unidades',
      ...precioParaEnviar('Costo', r.precioCosto, r.monedaCosto),
      ...precioParaEnviar('Venta', r.precioVenta, r.monedaVenta),
    })),
  });
  const alGuardar = (l: ListadoMateriales) => {
    queryClient.setQueryData(['listado', l.id], l);
    void queryClient.invalidateQueries({ queryKey: ['listados'] });
    if (!listado) navigate(`/materiales/listados/${l.id}`, { replace: true });
  };
  const guardar = useMutation({
    meta: { exito: listado ? 'Listado guardado.' : 'Listado creado.', error: 'No se pudo guardar el listado.' },
    mutationFn: () => (listado ? pedir<ListadoMateriales>(`/listados-materiales/${listado.id}`, 'PUT', body()) : pedir<ListadoMateriales>('/listados-materiales', 'POST', body())),
    onSuccess: alGuardar,
  });
  useCambiosSinGuardar(body(), guardar);
  const actualizarPrecios = useMutation({
    meta: { exito: 'Precios actualizados.', error: 'No se pudieron actualizar los precios.' },
    mutationFn: () => pedir<ListadoMateriales>(`/listados-materiales/${listado!.id}/actualizar-precios`, 'POST'),
    onSuccess: (l) => queryClient.setQueryData(['listado', l.id], l),
  });
  const duplicar = useMutation({
    meta: { exito: 'Listado duplicado.', error: 'No se pudo duplicar el listado.' },
    mutationFn: () => pedir<ListadoMateriales>(`/listados-materiales/${listado!.id}/duplicar`, 'POST'),
    onSuccess: (l) => {
      void queryClient.invalidateQueries({ queryKey: ['listados'] });
      navigate(`/materiales/listados/${l.id}`);
    },
  });
  const eliminar = useMutation({
    meta: { exito: 'Listado eliminado.', error: 'No se pudo eliminar el listado.' },
    mutationFn: () => pedir(`/listados-materiales/${listado!.id}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['listados'] });
      navigate('/materiales', { replace: true, state: SIN_AVISO });
    },
  });

  async function verPdf() {
    setErrorPdf(null);
    try {
      await verEnPestana(`/listados-materiales/${listado!.id}/pdf`);
    } catch (err) {
      setErrorPdf(err);
    }
  }
  /** El PDF de lo que está en pantalla, sin guardarlo. */
  const vistaPrevia = useMutation({
    mutationFn: () => verEnPestana(`/listados-materiales/vista-previa${listado ? `?listadoId=${listado.id}` : ''}`, body()),
  });
  const [falta, setFalta] = useState<string | null>(null);
  /** Avisa qué falta completar; true si ya se puede guardar o ver. */
  function completo() {
    setFalta(cargados.length ? null : 'Elegí al menos un material.');
    return cargados.length > 0;
  }
  function enviar(e: FormEvent) {
    e.preventDefault();
    if (completo()) guardar.mutate();
  }

  // Siempre en orden alfabético, también los que se dan de alta desde acá.
  const opcionesMateriales = [
    { value: A_MANO, label: 'Escribirlo a mano' },
    ...[...(materiales.data ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base', numeric: true })).map((m) => ({ value: m.id, label: `${m.nombre} (${m.unidad})` })),
  ];
  // El material del renglón puede estar inactivo y no venir en el catálogo: igual se ve.
  const opcionesDe = (r: RenglonForm) => (r.materialId && !porId.has(r.materialId) ? [...opcionesMateriales, { value: r.materialId, label: r.nombre }] : opcionesMateriales);
  return (
    <form onSubmit={enviar} className="space-y-6">
      <EncabezadoPagina
        titulo={listado ? listado.titulo : 'Nuevo listado'}
        tituloEnBarra
        migas={[{ texto: 'Materiales', a: '/materiales' }, { texto: listado ? listado.titulo : 'Nuevo listado' }]}
        acciones={
          listado && (
            <>
              <Boton variante="terciario" onClick={async () => (await confirmar({ titulo: '¿Duplicar el listado?', mensaje: 'Se crea un listado nuevo con los mismos materiales.', accion: 'Duplicar' })) && duplicar.mutate()} cargando={duplicar.isPending}>
                <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Duplicar
              </Boton>
              <Boton variante="terciario" onClick={() => void verPdf()}>
                <FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Ver PDF
              </Boton>
            </>
          )
        }
      />
      <AlertaError error={errorPdf ?? duplicar.error ?? eliminar.error ?? actualizarPrecios.error} />
      <Tarjeta etiqueta="Datos del listado">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6 xl:grid-cols-12 xl:gap-x-6 [&>*]:min-w-0">
          <Campo etiqueta="Título" className="sm:col-span-4 xl:col-span-9">
            <Entrada value={titulo} onChange={(e) => setTitulo(e.target.value)} required maxLength={200} />
          </Campo>
          <Campo etiqueta="Fecha" className="sm:col-span-2 xl:col-span-3">
            <Entrada type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </Campo>
          {/* Es para uno o para el otro: se ve solo el selector del elegido. */}
          <div className="grid content-start gap-1.5 sm:col-span-3 xl:col-span-6">
            <span className="text-[13px] font-semibold text-fk-grafito">¿Para quién es?</span>
            <div role="radiogroup" aria-label="¿Para quién es?" className="grid grid-cols-2 gap-2">
              {PARA.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={para === p.id}
                  onClick={() => setPara(p.id)}
                  className={`flex min-h-10 items-center justify-center gap-2 rounded-fk border px-2 py-2 text-sm font-semibold transition-colors ${
                    para === p.id ? 'border-fk-fiordo bg-fk-fiordo text-fk-blanco' : 'border-fk-borde bg-fk-blanco text-fk-grafito hover:bg-fk-niebla'
                  }`}
                >
                  <p.icono className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  {p.texto}
                </button>
              ))}
            </div>
          </div>
          {para === 'CLIENTE' ? (
            <Campo etiqueta="Cliente" className="sm:col-span-3 xl:col-span-6">
              <SelectorCliente value={clienteId} onChange={elegirCliente} actual={listado?.cliente} placeholder="Sin cliente" consumidorFinal />
            </Campo>
          ) : (
            <Campo etiqueta="Proveedor" className="sm:col-span-3 xl:col-span-6">
              <SelectorProveedor value={proveedorId} onChange={setProveedorId} actual={listado?.proveedor} />
            </Campo>
          )}
          {tiene('proyectos') && (
            <Campo etiqueta={etiqueta} className="sm:col-span-3 xl:col-span-4">
              <SelectorProyecto
                value={proyectoId}
                clienteId={clienteDelListado || undefined}
                onChange={(elegida) => {
                  setProyectoId(elegida);
                  completarCliente(clienteDeObra(elegida));
                  const deLaObra = presupuestoDeObra(elegida);
                  if (deLaObra && !presupuestoId) setPresupuestoId(deLaObra);
                }}
              />
            </Campo>
          )}
          {tiene('presupuestos') && (
            <Campo etiqueta="Presupuesto" className="sm:col-span-3 xl:col-span-4">
              <SelectorBuscable
                value={presupuestoId}
                onChange={(elegido) => {
                  setPresupuestoId(elegido);
                  completarCliente(clienteDePresupuesto(elegido));
                  const obra = obraDePresupuesto(elegido);
                  if (obra && !proyectoId && tiene('proyectos')) setProyectoId(obra);
                }}
                placeholder="Sin presupuesto"
                aria-label="Presupuesto"
                opciones={(presupuestos.data ?? []).filter((p) => !clienteDelListado || p.cliente.id === clienteDelListado).map((p) => ({ value: p.id, label: `${p.numero} · ${p.cliente.razonSocial}` }))}
              />
            </Campo>
          )}
          <Campo etiqueta="Entrega en" className="sm:col-span-6 xl:col-span-4">
            <Entrada value={destino} onChange={(e) => setDestino(e.target.value)} maxLength={300} placeholder="Dirección o destino de entrega" />
          </Campo>
        </div>
      </Tarjeta>

      <Tarjeta etiqueta="Renglones">
        {/* Igual que los ítems de un presupuesto: material, unidad, cantidad, importe unitario y subtotal. */}
        <div className="space-y-4">
          {completadoSolo && <Aviso tono="verde">Cargamos los materiales que lleva el presupuesto. Revisá las cantidades.</Aviso>}
          {paraTraer.length > 0 && (
            <Aviso tono="azul">
              El presupuesto lleva {paraTraer.length === 1 ? '1 material' : `${paraTraer.length} materiales`} según tus ítems frecuentes.{' '}
              <button type="button" className="font-semibold text-fk-fiordo underline-offset-2 hover:underline" onClick={() => void traerDelPresupuesto()}>
                Cargarlos
              </button>
            </Aviso>
          )}
          {renglones.map((r, i) => {
            const x = precioDe(r);
            return (
              <section key={r.clave} ref={animar.ref(r.clave)} data-fila={i + 1} aria-label={`Renglón ${i + 1}`} className="overflow-hidden rounded-fk border border-fk-borde bg-fk-blanco">
                <header className="flex min-h-11 items-center justify-between gap-2 border-b border-fk-borde bg-fk-blanco-roto py-1 pr-1 pl-3">
                  <span className="fk-etiqueta tabular-nums">Renglón {i + 1}</span>
                  <div className="flex gap-1">
                    <BotonIcono etiqueta="Subir" icono={ArrowUp} disabled={i === 0} onClick={() => mover(i, -1)} />
                    <BotonIcono etiqueta="Bajar" icono={ArrowDown} disabled={i === renglones.length - 1} onClick={() => mover(i, 1)} />
                    <BotonIcono etiqueta="Quitar renglón" icono={Trash2} peligro onClick={() => setRenglones((rs) => rs.filter((y) => y.clave !== r.clave))} />
                  </div>
                </header>
                <div className="grid grid-cols-2 gap-3 p-3 xl:grid-cols-[minmax(0,1fr)_9rem_8rem_12rem_9rem] xl:items-start [&>*]:min-w-0">
                  <div className="grid gap-2 max-xl:col-span-2">
                    <Campo etiqueta="Material" obligatorio>
                      <SelectorBuscable
                        value={r.materialId || (r.aMano ? A_MANO : '')}
                        onChange={(v) => elegirMaterial(r.clave, v)}
                        placeholder="Sin material"
                        placeholderBusqueda="Buscar material…"
                        aria-label={`Material del renglón ${i + 1}`}
                        opciones={opcionesDe(r)}
                        onCrear={(nombre) => setAlta({ clave: r.clave, nombre })}
                        textoCrear="Nuevo material"
                      />
                    </Campo>
                    {r.aMano && (
                      <Campo etiqueta="Qué es">
                        <Entrada value={r.nombre} onChange={(e) => cambiar(r.clave, 'nombre', e.target.value)} required maxLength={300} />
                      </Campo>
                    )}
                  </div>
                  <SelectorUnidad value={r.unidad} onChange={(v) => cambiar(r.clave, 'unidad', v)} />
                  <Campo etiqueta="Cantidad">
                    <EntradaNumero value={r.cantidad} onValueChange={(v) => cambiar(r.clave, 'cantidad', v)} maxDecimales={3} sinNegativos placeholder="1" />
                  </Campo>
                  <Campo etiqueta={x.m === 'USD' ? 'Importe unitario (dólares)' : 'Importe unitario'} className="max-xl:col-span-2">
                    <EntradaNumero value={x.p ?? ''} onValueChange={(v) => cambiarPrecio(r.clave, v)} sinNegativos />
                  </Campo>
                  {/* Calculado: cantidad × importe unitario. No es un campo. */}
                  <div className="flex items-center justify-between gap-1.5 max-xl:col-span-2 xl:grid xl:justify-stretch">
                    <span className="text-[13px] font-semibold text-fk-grafito xl:text-right">Subtotal</span>
                    <output className="fk-num flex min-h-10 items-center justify-end font-semibold text-fk-fiordo" aria-label={`Subtotal del renglón ${i + 1}`}>
                      {x.p ? dinero(subtotalDe(r), x.m) : '—'}
                    </output>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <Boton
            variante="terciario"
            disabled={hayIncompletos}
            data-tooltip={hayIncompletos ? 'Completá los renglones antes de agregar otro' : undefined}
            onClick={() => setRenglones((rs) => [...rs, vacio()])}
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            Agregar renglón
          </Boton>
          {hayFotos && (
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-fk-grafito">
              <input type="checkbox" checked={fotosEnPdf} onChange={(e) => setFotosEnPdf(e.target.checked)} />
              <IconoImagen className="h-4 w-4 text-fk-gris-texto" strokeWidth={1.75} aria-hidden />
              Fotos en el PDF
            </label>
          )}
          {totales.length > 0 && (
            <dl className="space-y-1 text-right">
              {totales.map(([m, t]) => (
                <div key={m} className="flex justify-end gap-6 text-base font-semibold text-fk-fiordo">
                  <dt>Total en {m === 'USD' ? 'dólares' : 'pesos'}</dt>
                  <dd className="fk-num">{dinero(t, m)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Tarjeta>

      <Tarjeta etiqueta="Observaciones">
        <div className="space-y-4">
          <Campo etiqueta="Observaciones" ayuda="Una por renglón. Por ejemplo, qué no contempla el cálculo.">
            <textarea className={`${claseInput} h-28`} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={3000} />
          </Campo>
          {listado && listado.precios !== 'NINGUNO' && (
            <Aviso tono="azul">
              Los precios quedan copiados al armar el listado: cambiar el catálogo no lo modifica.{' '}
              <button type="button" className="font-semibold text-fk-fiordo underline-offset-2 hover:underline" onClick={async () => (await confirmar({ titulo: '¿Actualizar los precios?', mensaje: 'Los precios del listado se reemplazan por los actuales del catálogo.', accion: 'Actualizar' })) && actualizarPrecios.mutate()}>
                <RefreshCw className="mr-1 inline h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                Actualizar con el catálogo
              </button>
            </Aviso>
          )}
        </div>
      </Tarjeta>

      {alta && (
        <MaterialModal
          material={null}
          nombreInicial={alta.nombre}
          onCerrar={() => setAlta(null)}
          onGuardado={(m) => {
            queryClient.setQueryData<Material[]>(['materiales', ''], (lista) => [...(lista ?? []), m]);
            elegirMaterial(alta.clave, m.id, m);
          }}
        />
      )}
      <AlertaError error={guardar.error ?? vistaPrevia.error} mensaje={falta} />
      <BarraAcciones>
        {listado && (
          <Boton variante="destructivo" onClick={async () => (await confirmar({ titulo: '¿Borrar el listado?', mensaje: 'Se borra el listado de materiales y no se puede recuperar.', accion: 'Borrar', peligro: true })) && eliminar.mutate()} cargando={eliminar.isPending}>
            Borrar
          </Boton>
        )}
        <Boton variante="terciario" onClick={() => navigate('/materiales')}>
          Cancelar
        </Boton>
        <Boton variante="terciario" cargando={vistaPrevia.isPending} onClick={(e) => e.currentTarget.form?.reportValidity() && completo() && vistaPrevia.mutate()}>
          Vista previa
        </Boton>
        <Boton type="submit" cargando={guardar.isPending}>
          {listado ? 'Guardar cambios' : 'Guardar listado'}
        </Boton>
      </BarraAcciones>
    </form>
  );
}
