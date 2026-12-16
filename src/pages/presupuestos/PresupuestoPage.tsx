import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Copy, FileText, HardHat, Pencil, Plus, Share2, Trash2, UserPlus } from 'lucide-react';
import { CompartirModal } from '@/components/CompartirModal';
import { confirmarCambioEstado, confirmarDuplicado, confirmarEliminacion } from '@/pages/presupuestos/confirmaciones';
import { EditorTexto, TextoFormato } from '@/components/EditorTexto';
import { EsqueletoCampos, EsqueletoLista, EsqueletoPagina, EsqueletoTarjeta } from '@/components/Esqueletos';
import {
  AccionesModal,
  BarraAcciones,
  AlertaError,
  Aviso,
  Boton,
  BotonIcono,
  Campo,
  EncabezadoPagina,
  Entrada,
  EntradaNumero,
  EtiquetaEstado,
  Modal,
  Selector,
  SelectorBuscable,
  Tarjeta,
} from '@/components/ui';
import { confirmarSalida, SIN_AVISO, useCambiosSinGuardar } from '@/lib/cambios';
import { useAnimarMovimiento } from '@/lib/animarMovimiento';
import { comoHtml, dinero, escaparHtml, ESTADOS_PRESUPUESTO, hoy, IVA_PRESUPUESTO, textoEnLinea, textoObservacion, textoSinFormato } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { Cliente, EstadoPresupuesto, ItemBiblioteca, IvaPresupuesto, Moneda, ObservacionCatalogo, PreferenciasEmpresa, Presupuesto } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { ClienteModal } from '@/pages/clientes/ClienteModal';
import { EditorPlan } from '@/pages/proyectos/EditorPlan';
import { hitosParaEnviar, sumaHitos, type HitoEditable } from '@/pages/proyectos/plan';
import { toast } from '@/lib/toasts';
import { ItemsModal } from './ItemsCatalogo';
import { ObservacionesModal } from './ObservacionesCatalogo';
import { alElegirUnidad, cantidadTexto, itemsDePresupuesto, nuevoItem, resultadoMedidas, separarCantidad, totalRenglon, UNIDADES_ITEM, type ItemForm, type UnidadItem } from './renglon';

const ALICUOTAS = ['21', '10.5', '27', '5', '2.5', '0'];

interface ObservacionForm {
  /** Id en el catálogo; sin id, es de un presupuesto guardado y ya no está ahí. */
  id?: string;
  texto: string;
  valor: string;
  llevaValor: boolean;
  elegida: boolean;
  /** Valor sugerido con el que vino: si no se tocó, sigue al del catálogo. */
  sugerido: string;
}

/**
 * Las observaciones del formulario, al día con un catálogo que cambió: se conserva lo tildado y lo escrito,
 * una editada toma su texto nuevo y una recién creada entra tildada si `tildarNuevas`. Una que se quitó
 * queda solo si estaba tildada.
 */
function conCatalogo(actuales: ObservacionForm[], catalogo: ObservacionCatalogo[], tildarNuevas: boolean): ObservacionForm[] {
  const usadas = new Set<ObservacionForm>();
  const delCatalogo = catalogo.map((o) => {
    const sugerido = o.valorSugerido ?? '';
    const previa = actuales.find((x) => x.id === o.id) ?? actuales.find((x) => !x.id && x.texto === o.texto);
    if (previa) usadas.add(previa);
    return {
      id: o.id,
      texto: o.texto,
      llevaValor: o.llevaValor,
      elegida: previa ? previa.elegida : tildarNuevas,
      valor: previa && previa.valor !== previa.sugerido ? previa.valor : sugerido,
      sugerido,
    };
  });
  const sueltas = actuales.filter((x) => !usadas.has(x) && x.elegida && !catalogo.some((o) => o.texto === x.texto));
  return [...delCatalogo, ...sueltas.map((x) => ({ ...x, id: undefined }))];
}

function sumarDias(ymd: string, dias: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Alta, edición y vista de un presupuesto (editable solo en borrador). */
export function PresupuestoPage() {
  const { id } = useParams();
  const { pedir } = useApi();
  const existente = useQuery({ queryKey: ['presupuesto', id], queryFn: () => pedir<Presupuesto>(`/presupuestos/${id}`), enabled: Boolean(id) });
  const catalogo = useQuery({ queryKey: ['presupuestos', 'observaciones'], queryFn: () => pedir<ObservacionCatalogo[]>('/presupuestos/biblioteca/observaciones') });
  const preferencias = useQuery({ queryKey: ['preferencias'], queryFn: () => pedir<PreferenciasEmpresa>('/configuracion/preferencias') });
  if (existente.error) return <AlertaError error={existente.error} />;
  if ((id && !existente.data) || !catalogo.data || !preferencias.data)
    return (
      <EsqueletoPagina
        migas={[{ texto: 'Presupuestos', a: '/presupuestos' }]}
        actual={id ? undefined : 'Nuevo presupuesto'}
        junto={Boolean(id)}
        acciones={id ? 2 : 0}
      >
        <EsqueletoTarjeta titulo={false}>
          <EsqueletoCampos campos={6} />
        </EsqueletoTarjeta>
        <EsqueletoTarjeta titulo={false}>
          <EsqueletoLista filas={3} />
        </EsqueletoTarjeta>
      </EsqueletoPagina>
    );
  return <Formulario key={existente.data ? `${existente.data.id}-${existente.data.estado}` : 'nuevo'} presupuesto={existente.data} catalogo={catalogo.data} diasValidez={preferencias.data.diasValidezPresupuesto} />;
}

function Formulario({ presupuesto, catalogo, diasValidez }: { presupuesto?: Presupuesto; catalogo: ObservacionCatalogo[]; diasValidez: number }) {
  const { pedir, verEnPestana } = useApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { etiqueta, etiquetaMin, tiene } = useEmpresa();
  const editable = !presupuesto || presupuesto.editable;
  const clientes = useQuery({ queryKey: ['clientes', 'todos'], queryFn: () => pedir<Cliente[]>('/clientes') });
  const [params] = useSearchParams();

  // Desde la ficha del cliente llega ya elegido (?cliente=).
  const [clienteId, setClienteId] = useState(presupuesto?.clienteId ?? params.get('cliente') ?? '');
  const [altaCliente, setAltaCliente] = useState(false);
  const [fecha, setFecha] = useState(presupuesto?.fecha ?? hoy());
  const [vencimiento, setVencimiento] = useState(presupuesto?.fechaVencimiento ?? sumarDias(hoy(), diasValidez));
  const [vencimientoTocado, setVencimientoTocado] = useState(Boolean(presupuesto));
  const [titulo, setTitulo] = useState(presupuesto?.titulo ?? '');
  const [lugar, setLugar] = useState(presupuesto?.lugar ?? '');
  const [moneda, setMoneda] = useState<Moneda>(presupuesto?.moneda ?? 'ARS');
  const [importeGlobal, setImporteGlobal] = useState(presupuesto?.importeGlobal ?? '');
  const [ivaModo, setIvaModo] = useState<IvaPresupuesto>(presupuesto?.ivaModo ?? 'NO_INCLUYE');
  const [alicuota, setAlicuota] = useState(presupuesto?.alicuotaIva ?? '21');
  const [items, setItems] = useState<ItemForm[]>(() => (presupuesto ? itemsDePresupuesto(presupuesto) : [nuevoItem()]));
  const [observaciones, setObservaciones] = useState<ObservacionForm[]>(() => {
    const guardadas = presupuesto?.observaciones ?? [];
    const delCatalogo = catalogo.map((o) => {
      const g = guardadas.find((x) => x.texto === o.texto);
      const sugerido = o.valorSugerido ?? '';
      return { id: o.id, texto: o.texto, llevaValor: o.llevaValor, elegida: presupuesto ? Boolean(g) : o.porDefecto, valor: g?.valor ?? sugerido, sugerido };
    });
    const extras = guardadas.filter((g) => !catalogo.some((o) => o.texto === g.texto)).map((g) => ({ texto: g.texto, llevaValor: Boolean(g.valor), elegida: true, valor: g.valor ?? '', sugerido: '' }));
    return [...delCatalogo, ...extras];
  });
  const [editarItems, setEditarItems] = useState(false);
  const [editarObservaciones, setEditarObservaciones] = useState(false);
  // El catálogo se puede cambiar desde acá mismo (ObservacionesModal) sin perder lo cargado.
  const [catalogoVisto, setCatalogoVisto] = useState(catalogo);
  if (editable && catalogo !== catalogoVisto) {
    setCatalogoVisto(catalogo);
    setObservaciones(conCatalogo(observaciones, catalogo, editarObservaciones));
  }
  const [notas, setNotas] = useState(presupuesto?.notas ?? '');
  /** Con algún ítem con importe, el total es la suma; si ninguno tiene, se escribe un importe por todo. */
  const conImportes = items.some((i) => totalRenglon(i) !== null);
  /** Con el importe por todo ya escrito, los ítems no muestran sus importes. Al borrarlo, vuelven. */
  const totalUnico = !conImportes && Number(importeGlobal) > 0;
  const guardados = useQuery({ queryKey: ['presupuestos', 'biblioteca'], queryFn: () => pedir<ItemBiblioteca[]>('/presupuestos/biblioteca/items'), enabled: editable });
  const sugerencias = useMemo(
    () => (guardados.data ?? []).map((b) => ({ id: b.id, texto: textoEnLinea(b.descripcion), detalle: b.importeUnitario ? dinero(b.importeUnitario, b.moneda) : undefined })),
    [guardados.data],
  );
  const cambiarItem = (clave: string, cambio: (i: ItemForm) => Partial<ItemForm>) => setItems((xs) => xs.map((x) => (x.clave === clave ? { ...x, ...cambio(x) } : x)));
  const usarSugerencia = (clave: string, id: string) => {
    const b = guardados.data?.find((x) => x.id === id);
    if (!b) return;
    // El importe guardado sirve solo si es de la misma moneda y no se está cotizando con un total único.
    const importe = b.importeUnitario && b.moneda === moneda && !totalUnico ? b.importeUnitario : '';
    cambiarItem(clave, (i) => ({ descripcion: b.descripcion, unitario: i.unitario || (i.totalFijo ? '' : importe) }));
  };
  const [crearObra, setCrearObra] = useState(false);
  const [compartir, setCompartir] = useState(false);
  /** Qué falta completar, al intentar guardar. */
  const [falta, setFalta] = useState<string | null>(null);
  const [errorPdf, setErrorPdf] = useState<unknown>(null);

  useEffect(() => {
    if (!vencimientoTocado && fecha) setVencimiento(sumarDias(fecha, diasValidez));
  }, [fecha, vencimientoTocado, diasValidez]);

  const subtotal = conImportes ? items.reduce((s, i) => s + (totalRenglon(i) ?? 0), 0) : Number(importeGlobal) || 0;
  const sinDescripcion = (i: ItemForm) => !textoSinFormato(i.descripcion).trim();
  // No se agrega un ítem nuevo mientras haya alguno sin descripción.
  const hayIncompletos = items.some(sinDescripcion);
  const iva = ivaModo === 'DISCRIMINADO' ? Math.round(subtotal * Number(alicuota)) / 100 : 0;

  const body = () => ({
    clienteId,
    fecha,
    fechaVencimiento: vencimiento,
    titulo: titulo.trim() || undefined,
    lugar: lugar.trim() || undefined,
    moneda,
    formaCotizar: conImportes ? 'POR_ITEM' : 'GLOBAL',
    importeGlobal: !conImportes && importeGlobal ? Number(importeGlobal).toFixed(2) : null,
    ivaModo,
    alicuotaIva: alicuota,
    items: items
      .filter((i) => !sinDescripcion(i))
      .map((i) => ({
        cantidad: cantidadTexto(i) || undefined,
        descripcion: i.descripcion,
        // El total del renglón lo calcula el backend; solo va el de un presupuesto viejo sin importe unitario.
        ...(!conImportes ? {} : i.unitario !== '' ? { importeUnitario: Number(i.unitario).toFixed(2) } : { importe: i.totalFijo ?? null }),
      })),
    observaciones: observaciones.filter((o) => o.elegida).map((o) => ({ texto: o.texto, ...(textoSinFormato(o.valor).trim() ? { valor: o.valor.trim() } : {}) })),
    notas: notas.replace(/<[^>]*>/g, '').trim() ? notas : undefined,
  });

  const alGuardar = (p: Presupuesto) => {
    queryClient.setQueryData(['presupuesto', p.id], p);
    void queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
    if (!presupuesto) navigate(`/presupuestos/${p.id}`, { replace: true });
  };
  const guardar = useMutation({
    meta: { exito: presupuesto ? 'Cambios guardados.' : 'Presupuesto creado.', error: 'No se pudo guardar el presupuesto.' },
    mutationFn: () => (presupuesto ? pedir<Presupuesto>(`/presupuestos/${presupuesto.id}`, 'PUT', body()) : pedir<Presupuesto>('/presupuestos', 'POST', body())),
    onSuccess: alGuardar,
  });
  useCambiosSinGuardar(body(), guardar);
  // Al cambiar el cliente se borra el error del último guardado (ej.: "Elegí un cliente.").
  const elegirCliente = (id: string) => {
    setClienteId(id);
    guardar.reset();
  };
  const estado = useMutation({
    meta: { error: 'No se pudo cambiar el estado.' },
    mutationFn: (e: Exclude<EstadoPresupuesto, 'VENCIDO'>) => pedir<Presupuesto>(`/presupuestos/${presupuesto!.id}/estado`, 'PATCH', { estado: e }),
    onSuccess: (p, e) => {
      const mensajes = { BORRADOR: 'Volvió a borrador.', ENVIADO: 'Presupuesto marcado como enviado.', ACEPTADO: 'Presupuesto aceptado.', RECHAZADO: 'Presupuesto rechazado.' };
      toast.exito(mensajes[e]);
      alGuardar(p);
    },
  });
  const duplicar = useMutation({
    meta: { exito: 'Presupuesto duplicado.', error: 'No se pudo duplicar el presupuesto.' },
    mutationFn: (reemplaza: boolean) => pedir<Presupuesto>(`/presupuestos/${presupuesto!.id}/duplicar`, 'POST', { reemplaza }),
    onSuccess: (p) => {
      void queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
      void queryClient.invalidateQueries({ queryKey: ['presupuesto', presupuesto!.id] });
      navigate(`/presupuestos/${p.id}`, { state: SIN_AVISO });
    },
  });
  const eliminar = useMutation({
    meta: { exito: 'Borrador eliminado.', error: 'No se pudo eliminar el presupuesto.' },
    mutationFn: () => pedir(`/presupuestos/${presupuesto!.id}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
      navigate('/presupuestos', { replace: true, state: SIN_AVISO });
    },
  });

  // Acciones importantes: siempre con confirmación (pages/presupuestos/confirmaciones.ts).
  async function cambiarEstado(nuevo: Exclude<EstadoPresupuesto, 'VENCIDO'>) {
    // Las dos parten de lo guardado: los cambios que no se guardaron se pierden.
    if (!(await confirmarSalida())) return;
    if (presupuesto && (await confirmarCambioEstado(presupuesto.numero, nuevo))) estado.mutate(nuevo);
  }
  async function duplicarPresupuesto(reemplaza: boolean) {
    if (!(await confirmarSalida())) return;
    if (presupuesto && (await confirmarDuplicado(presupuesto.numero, reemplaza))) duplicar.mutate(reemplaza);
  }

  async function verPdf() {
    setErrorPdf(null);
    try {
      await verEnPestana(`/presupuestos/${presupuesto!.id}/pdf`);
    } catch (err) {
      setErrorPdf(err);
    }
  }

  /** Avisa qué falta completar; true si ya se puede guardar o ver. */
  function completo() {
    const falta = items.some((i) => sinDescripcion(i) && totalRenglon(i) !== null)
      ? 'Hay un ítem con importe y sin descripción.'
      : items.every(sinDescripcion)
        ? 'Escribí al menos un ítem.'
        : !conImportes && !Number(importeGlobal)
          ? 'Poné el importe de algún ítem o el importe total del presupuesto.'
          : null;
    setFalta(falta);
    return !falta;
  }
  function enviar(e: FormEvent) {
    e.preventDefault();
    if (completo()) guardar.mutate();
  }
  /** El PDF de lo que está en pantalla, sin guardarlo. */
  const vistaPrevia = useMutation({
    mutationFn: () => verEnPestana(`/presupuestos/vista-previa${presupuesto ? `?presupuestoId=${presupuesto.id}` : ''}`, body()),
  });

  const animarItems = useAnimarMovimiento();
  const mover = (i: number, d: -1 | 1) => {
    animarItems.capturar();
    setItems((xs) => {
      const c = [...xs];
      const [x] = c.splice(i, 1);
      c.splice(i + d, 0, x);
      return c;
    });
  };
  const $ = (v: number | string) => dinero(v, moneda);
  const importeVisible = (i: ItemForm) => {
    const total = totalRenglon(i);
    if (total !== null) return $(total);
    return conImportes && !sinDescripcion(i) ? 'Incluido' : '—';
  };
  const e = presupuesto?.estado;

  return (
    <form onSubmit={enviar} className="space-y-6">
      <EncabezadoPagina
        titulo={presupuesto ? `Presupuesto ${presupuesto.numero}` : 'Nuevo presupuesto'}
        tituloEnBarra
        migas={[{ texto: 'Presupuestos', a: '/presupuestos' }, { texto: presupuesto ? presupuesto.numero : 'Nuevo presupuesto' }]}
        junto={e && <EtiquetaEstado estado={ESTADOS_PRESUPUESTO[e]} />}
        inicio={
          presupuesto && (
            <>
              {e === 'BORRADOR' && (
                <Boton variante="secundario" onClick={() => void cambiarEstado('ENVIADO')} cargando={estado.isPending && estado.variables === 'ENVIADO'}>
                  Marcar como enviado
                </Boton>
              )}
              {e === 'ENVIADO' && (
                <Boton variante="terciario" onClick={() => void cambiarEstado('BORRADOR')}>
                  Volver a borrador
                </Boton>
              )}
              {e && ['BORRADOR', 'ENVIADO', 'VENCIDO'].includes(e) && (
                <>
                  <Boton variante="secundario" onClick={() => void cambiarEstado('ACEPTADO')}>
                    Aceptado
                  </Boton>
                  <Boton variante="destructivo" onClick={() => void cambiarEstado('RECHAZADO')}>
                    Rechazado
                  </Boton>
                </>
              )}
              {e && ['ENVIADO', 'ACEPTADO'].includes(e) && !presupuesto.proyectoId && (
                <Boton variante="terciario" onClick={() => void duplicarPresupuesto(true)}>
                  Duplicar y reemplazar
                </Boton>
              )}
              {e === 'ACEPTADO' && tiene('proyectos') && (
                presupuesto.proyectoId ? (
                  <Boton variante="fantasma" onClick={() => navigate(`/proyectos/${presupuesto.proyectoId}`)}>
                    <HardHat className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                    Ver {etiquetaMin}
                  </Boton>
                ) : (
                  <Boton variante="secundario" onClick={() => setCrearObra(true)}>
                    <HardHat className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                    Crear {etiquetaMin}
                  </Boton>
                )
              )}
              {/* Aviso en la misma fila que los botones (si no entra, pasa abajo). */}
              {!editable && (
                <Aviso tono="azul">
                  {e === 'VENCIDO'
                    ? 'Venció sin aceptarse ni rechazarse. Duplicalo para mandarlo con fecha nueva.'
                    : 'Ya no es un borrador: para cambiarlo, duplicalo. El duplicado puede reemplazar a este (queda rechazado).'}
                </Aviso>
              )}
            </>
          )
        }
        acciones={
          presupuesto && (
            <>
              <Boton variante="terciario" onClick={() => void verPdf()}>
                <FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Ver PDF
              </Boton>
              <Boton variante="terciario" cargando={duplicar.isPending && !duplicar.variables} onClick={() => void duplicarPresupuesto(false)}>
                <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Duplicar
              </Boton>
              <Boton variante="terciario" onClick={() => setCompartir(true)}>
                <Share2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                Compartir
              </Boton>
            </>
          )
        }
      />
      <AlertaError error={errorPdf ?? estado.error ?? duplicar.error ?? eliminar.error} />

      <fieldset disabled={!editable} className="space-y-6">
        <Tarjeta etiqueta="Datos del presupuesto">
          {/* En pantallas anchas, dos filas parejas: Cliente | Trabajo, y Obra | Fecha, Válido hasta y Moneda. */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-6 xl:grid-cols-12 xl:gap-x-6 [&>*]:min-w-0">
            <Campo etiqueta="Cliente" className="col-span-2 sm:col-span-6">
              <div className="flex gap-2">
                <SelectorBuscable
                  value={clienteId}
                  onChange={elegirCliente}
                  placeholder="Elegí un cliente"
                  aria-label="Cliente"
                  opciones={(clientes.data ?? []).filter((c) => c.activo || c.id === clienteId).map((c) => ({ value: c.id, label: c.razonSocial }))}
                  className="flex-1"
                />
                {editable && (
                  <Boton variante="terciario" onClick={() => setAltaCliente(true)} className="shrink-0">
                    <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                    Nuevo
                  </Boton>
                )}
              </div>
            </Campo>
            <Campo etiqueta="Trabajo" className="col-span-2 sm:col-span-3 xl:col-span-6">
              <Entrada value={titulo} onChange={(x) => setTitulo(x.target.value)} maxLength={200} placeholder="Cubierta de galpón" />
            </Campo>
            <Campo etiqueta={`${etiqueta}`} className="col-span-2 sm:col-span-3 xl:col-span-6">
              <Entrada value={lugar} onChange={(x) => setLugar(x.target.value)} maxLength={300} placeholder="Costa Doll, Entre Ríos" />
            </Campo>
            <Campo etiqueta="Fecha" className="sm:col-span-2">
              <Entrada type="date" value={fecha} onChange={(x) => setFecha(x.target.value)} required />
            </Campo>
            <Campo etiqueta="Válido hasta" className="sm:col-span-2">
              <Entrada
                type="date"
                value={vencimiento}
                onChange={(x) => {
                  setVencimiento(x.target.value);
                  setVencimientoTocado(true);
                }}
                required
              />
            </Campo>
            <Campo etiqueta="Moneda" className="col-span-2">
              <Selector value={moneda} onChange={(x) => setMoneda(x.target.value as Moneda)}>
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Selector>
            </Campo>
          </div>
        </Tarjeta>

        <Tarjeta etiqueta="Ítems">
          <div className="mb-2 flex h-5 items-center gap-1">
            <span className="text-[13px] font-semibold text-fk-grafito">Ítems</span>
            {editable && (
              <button
                type="button"
                onClick={() => setEditarItems(true)}
                aria-label="Editar los ítems guardados"
                title="Editar los ítems guardados"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk text-fk-gris-texto hover:text-fk-fiordo sm:h-8 sm:w-8"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
              </button>
            )}
          </div>
          <div className="space-y-3">
            {items.map((it, i) => (
              <section key={it.clave} ref={animarItems.ref(it.clave)} aria-label={`Ítem ${i + 1}`} className="overflow-hidden rounded-fk border border-fk-borde bg-fk-blanco">
                {/* Encabezado de cada ítem: número y acciones, sobre blanco roto para separar un ítem del otro. */}
                <header className="flex min-h-11 items-center justify-between gap-2 border-b border-fk-borde bg-fk-blanco-roto py-1 pr-1 pl-3">
                  <span className="fk-etiqueta tabular-nums">Ítem {i + 1}</span>
                  {editable && (
                    <div className="flex gap-1">
                      <BotonIcono etiqueta="Subir" icono={ArrowUp} disabled={i === 0} onClick={() => mover(i, -1)} />
                      <BotonIcono etiqueta="Bajar" icono={ArrowDown} disabled={i === items.length - 1} onClick={() => mover(i, 1)} />
                      <BotonIcono etiqueta="Quitar ítem" icono={Trash2} peligro onClick={() => setItems((xs) => xs.filter((y) => y.clave !== it.clave))} />
                    </div>
                  )}
                </header>
                <div className={`grid grid-cols-2 gap-3 p-3 xl:items-start [&>*]:min-w-0 ${totalUnico ? 'xl:grid-cols-[minmax(0,1fr)_6.5rem_10rem]' : 'xl:grid-cols-[minmax(0,1fr)_6.5rem_10rem_8rem_8.5rem]'}`}>
                  <div className="max-xl:col-span-2">
                    {editable ? (
                      <EditorTexto
                        rotulo="Descripción"
                        etiqueta={`Descripción del ítem ${i + 1}`}
                        minAlto="min-h-9"
                        value={it.descripcion}
                        onChange={(h) => cambiarItem(it.clave, () => ({ descripcion: h }))}
                        sugerencias={sugerencias}
                        onElegirSugerencia={(id) => usarSugerencia(it.clave, id)}
                      />
                    ) : (
                      <div className="grid content-start gap-1.5">
                        <span className="text-[13px] font-semibold text-fk-grafito">Descripción</span>
                        <TextoFormato html={it.descripcion} className="rounded-fk border border-fk-borde px-3 py-2" />
                      </div>
                    )}
                  </div>
                  <Campo etiqueta="Unidad">
                    <Selector value={it.unidad} onChange={(x) => cambiarItem(it.clave, (y) => alElegirUnidad(y, x.target.value as UnidadItem))}>
                      {UNIDADES_ITEM.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.texto}
                        </option>
                      ))}
                    </Selector>
                  </Campo>
                  {it.unidad === 'm' ? (
                    <div className="grid content-start gap-x-2 gap-y-1 [grid-template-columns:1fr_1fr] [&>*]:min-w-0">
                      <Campo etiqueta="Ancho">
                        <EntradaNumero value={it.cantidad} onValueChange={(v) => cambiarItem(it.clave, () => ({ cantidad: v }))} maxDecimales={4} sinNegativos />
                      </Campo>
                      <Campo etiqueta="Largo">
                        <EntradaNumero value={it.largo} onValueChange={(v) => cambiarItem(it.clave, () => ({ largo: v }))} maxDecimales={4} sinNegativos />
                      </Campo>
                      {resultadoMedidas(it) && <span className="col-span-2 text-xs text-fk-gris-texto">{resultadoMedidas(it)}</span>}
                    </div>
                  ) : (
                    <div className={it.unidad === 'otro' ? 'grid content-start gap-x-2 [grid-template-columns:3fr_2fr] [&>*]:min-w-0' : ''}>
                      {it.unidad === 'otro' && (
                        <Campo etiqueta="¿Cuál?">
                          <Entrada value={it.otra} onChange={(x) => cambiarItem(it.clave, () => ({ otra: x.target.value }))} maxLength={15} placeholder="juegos" />
                        </Campo>
                      )}
                      <Campo etiqueta="Cantidad" ayuda={resultadoMedidas(it)}>
                        <Entrada
                          value={it.cantidad}
                          onChange={(x) => cambiarItem(it.clave, () => ({ cantidad: x.target.value }))}
                          // Si escribió acá la unidad o las medidas ("120 m²", "10 x 12"), pasan a sus campos.
                          onBlur={() =>
                            cambiarItem(it.clave, (y) => {
                              const separada = separarCantidad(y.cantidad);
                              // "2 x 25" con kg ya elegido son kilos, no metros.
                              const sinUnidad = !y.unidad || /[^\d\s.,x×*]/i.test(y.cantidad);
                              return separada?.unidad && sinUnidad ? separada : {};
                            })
                          }
                          maxLength={24}
                          placeholder="1"
                        />
                      </Campo>
                    </div>
                  )}
                  {!totalUnico && (
                    <>
                      <Campo etiqueta="Importe unitario" className="max-xl:col-span-2">
                        <EntradaNumero value={it.unitario} onValueChange={(v) => cambiarItem(it.clave, () => ({ unitario: v }))} sinNegativos />
                      </Campo>
                      {/* Calculado: cantidad × importe unitario. No es un campo. */}
                      <div className="flex items-center justify-between gap-1.5 max-xl:col-span-2 xl:grid xl:justify-stretch">
                        <span className="text-[13px] font-semibold text-fk-grafito xl:text-right">Importe total</span>
                        <output className="fk-num flex min-h-10 items-center justify-end font-semibold text-fk-fiordo" aria-label={`Importe total del ítem ${i + 1}`}>
                          {importeVisible(it)}
                        </output>
                      </div>
                    </>
                  )}
                </div>
              </section>
            ))}
            {/* El total único va a la derecha, debajo de la columna "Importe total" de los ítems. */}
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              {editable && (
                <Boton
                  variante="terciario"
                  disabled={hayIncompletos}
                  title={hayIncompletos ? 'Completá los ítems antes de agregar otro' : undefined}
                  onClick={() => setItems((xs) => [...xs, nuevoItem()])}
                >
                  <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
                  Agregar ítem
                </Boton>
              )}
              {!conImportes && (
                <Campo
                  etiqueta="Importe total del presupuesto"
                  ayuda={!editable ? undefined : totalUnico ? 'Si lo borrás, podés poner el importe de cada ítem.' : 'Un solo importe por todo, si no ponés el de cada ítem.'}
                  className="md:ml-auto md:w-80 md:[&>span]:text-right"
                >
                  <EntradaNumero value={importeGlobal} onValueChange={setImporteGlobal} sinNegativos />
                </Campo>
              )}
            </div>
          </div>
          {/* Al pie de los ítems: los totales siguen la columna "Importe total". */}
          <div role="group" aria-label="IVA y total" className="mt-5 flex flex-col gap-5 border-t border-fk-borde pt-5 md:flex-row md:items-start md:justify-between">
            <div className="grid gap-4 sm:grid-cols-2 md:w-[36rem] md:min-w-0">
              <Campo etiqueta="IVA">
                <Selector value={ivaModo} onChange={(x) => setIvaModo(x.target.value as IvaPresupuesto)}>
                  {Object.entries(IVA_PRESUPUESTO).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </Selector>
              </Campo>
              {ivaModo === 'DISCRIMINADO' && (
                <Campo etiqueta="Alícuota">
                  <Selector value={alicuota} onChange={(x) => setAlicuota(x.target.value)}>
                    {ALICUOTAS.map((a) => (
                      <option key={a} value={a}>
                        {a.replace('.', ',')}%
                      </option>
                    ))}
                  </Selector>
                </Campo>
              )}
            </div>
            <dl className="space-y-2 text-sm md:w-64 md:shrink-0 md:pr-[13px] xl:w-80">
              {ivaModo === 'DISCRIMINADO' && (
                <>
                  <div className="flex justify-between">
                    <dt>Subtotal</dt>
                    <dd className="fk-num">{$(subtotal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>IVA {alicuota.replace('.', ',')}%</dt>
                    <dd className="fk-num">{$(iva)}</dd>
                  </div>
                </>
              )}
              <div className="flex justify-between text-base font-semibold text-fk-fiordo">
                <dt>{ivaModo === 'DISCRIMINADO' ? 'Total con IVA' : ivaModo === 'NO_INCLUYE' ? 'Total (no incluye IVA)' : 'Total'}</dt>
                <dd className="fk-num">{$(subtotal + iva)}</dd>
              </div>
            </dl>
          </div>
        </Tarjeta>

        <Tarjeta etiqueta="Observaciones y notas">
          <div className="grid gap-5 xl:grid-cols-2 xl:gap-6 [&>*]:min-w-0">
            <div className="flex flex-col gap-2">
              <span className="flex h-5 items-center text-[13px] font-semibold text-fk-grafito">Notas</span>
              {editable ? <EditorTexto ocuparAlto etiqueta="Notas" value={notas} onChange={setNotas} placeholder="Texto libre antes de las observaciones" /> : notas ? <TextoFormato html={notas} /> : <p className="text-sm text-fk-gris-texto">Sin notas.</p>}
            </div>
            <div className="space-y-2">
              <div className="flex h-5 items-center gap-1">
                <span className="text-[13px] font-semibold text-fk-grafito">Observaciones</span>
                {editable && (
                  <button
                    type="button"
                    onClick={() => setEditarObservaciones(true)}
                    aria-label="Editar las observaciones guardadas"
                    title="Editar las observaciones guardadas"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-fk text-fk-gris-texto hover:text-fk-fiordo sm:h-8 sm:w-8"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
                  </button>
                )}
              </div>
              <ul aria-label="Lista de observaciones" className="space-y-3 rounded-fk border border-fk-borde p-3">
                {observaciones.map((o, i) => (
                  <li key={o.texto} className={`space-y-1 ${!editable && !o.elegida ? 'hidden' : ''}`}>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={o.elegida} onChange={(x) => setObservaciones((os) => os.map((y, j) => (j === i ? { ...y, elegida: x.target.checked } : y)))} />
                      {/* El texto viene saneado del catálogo. Mientras se edita, el valor va como texto (su formato se ve en el editor de abajo). */}
                      <TextoFormato
                        className="min-w-0"
                        html={
                          o.llevaValor && editable
                            ? comoHtml(o.texto).replace('{valor}', escaparHtml(textoSinFormato(o.valor).trim()) || '…')
                            : textoObservacion({ texto: comoHtml(o.texto), valor: o.llevaValor ? comoHtml(o.valor) : undefined })
                        }
                      />
                    </label>
                    {o.llevaValor && o.elegida && editable && (
                      <div className="ml-6 max-w-md min-w-0">
                        <EditorTexto
                          etiqueta={`Valor de: ${textoSinFormato(o.texto)}`}
                          value={o.valor}
                          onChange={(html) => setObservaciones((os) => os.map((y, j) => (j === i ? { ...y, valor: html } : y)))}
                          minAlto="min-h-10"
                        />
                      </div>
                    )}
                  </li>
                ))}
                {observaciones.length === 0 && <li className="text-sm text-fk-gris-texto">{editable ? 'Todavía no tenés observaciones. Tocá el lápiz para crear una.' : 'Sin observaciones.'}</li>}
              </ul>
            </div>
          </div>
        </Tarjeta>
      </fieldset>

      <AlertaError error={guardar.error ?? vistaPrevia.error} mensaje={falta} />
      <BarraAcciones>
        {presupuesto?.estado === 'BORRADOR' && (
          <Boton variante="destructivo" cargando={eliminar.isPending} onClick={async () => (await confirmarEliminacion(presupuesto.numero)) && eliminar.mutate()}>
            Eliminar
          </Boton>
        )}
        {editable && (
          <>
            <Boton variante="terciario" onClick={() => navigate('/presupuestos')}>
              Cancelar
            </Boton>
            <Boton
              variante="terciario"
              cargando={vistaPrevia.isPending}
              disabled={!clienteId}
              onClick={(x) => x.currentTarget.form?.reportValidity() && completo() && vistaPrevia.mutate()}
            >
              Vista previa
            </Boton>
            <Boton type="submit" cargando={guardar.isPending} disabled={!clienteId}>
              {presupuesto ? 'Guardar cambios' : 'Guardar presupuesto'}
            </Boton>
          </>
        )}
      </BarraAcciones>

      {editarItems && <ItemsModal onCerrar={() => setEditarItems(false)} />}
      {editarObservaciones && <ObservacionesModal onCerrar={() => setEditarObservaciones(false)} />}
      {crearObra && presupuesto && <CrearObraModal presupuesto={presupuesto} onCerrar={() => setCrearObra(false)} />}
      {compartir && presupuesto && (
        <CompartirModal
          abierto
          onCerrar={() => setCompartir(false)}
          titulo={`Compartir presupuesto ${presupuesto.numero}`}
          rutaPdf={`/presupuestos/${presupuesto.id}/pdf`}
          nombreArchivo={`Presupuesto_${presupuesto.numero}.pdf`}
          mensaje={`Presupuesto${presupuesto.titulo ? `: ${presupuesto.titulo}` : ''} (PDF adjunto).`}
          emailSugerido={clientes.data?.find((c) => c.id === presupuesto.clienteId)?.email}
          enviarEmail={(datos) => pedir(`/presupuestos/${presupuesto.id}/enviar-email`, 'POST', datos)}
          avisoAlCompartir={presupuesto.estado === 'BORRADOR' ? 'El presupuesto queda marcado como enviado.' : undefined}
          onCompartido={(medio) => {
            // Mandarlo desde el sistema lo marca como enviado si era un borrador. Por email lo hace el
            // backend (acá solo se refresca); por WhatsApp no hay confirmación del servidor: se marca acá.
            if (medio === 'email') {
              void queryClient.invalidateQueries({ queryKey: ['presupuesto', presupuesto.id] });
              void queryClient.invalidateQueries({ queryKey: ['presupuestos'] });
            } else if (presupuesto.estado === 'BORRADOR') {
              estado.mutate('ENVIADO');
            }
          }}
        />
      )}
      <ClienteModal
        abierto={altaCliente}
        valoresIniciales={{ tipoDocumento: 'CONSUMIDOR_FINAL', condicionIva: 'CONSUMIDOR_FINAL' }}
        onCerrar={() => setAltaCliente(false)}
        onGuardado={(c) => {
          void queryClient.invalidateQueries({ queryKey: ['clientes'] });
          elegirCliente(c.id);
          setAltaCliente(false);
        }}
      />
    </form>
  );
}

/** Crear la obra desde el presupuesto aceptado: el acordado sale del total y los hitos de la condición de pago. */
function CrearObraModal({ presupuesto, onCerrar }: { presupuesto: Presupuesto; onCerrar: () => void }) {
  const { pedir } = useApi();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { etiquetaMin } = useEmpresa();
  const acordado = presupuesto.ivaModo === 'NO_INCLUYE' ? presupuesto.subtotal : presupuesto.total;
  const condicion = presupuesto.observaciones.find((o) => textoSinFormato(o.texto).toLowerCase().startsWith('condición de pago'));
  const [nombre, setNombre] = useState(presupuesto.titulo ?? presupuesto.lugar ?? '');
  const [hitos, setHitos] = useState<HitoEditable[]>([]);
  const descuadre = hitos.length > 0 && Math.abs(sumaHitos(hitos) - Number(acordado)) > 0.004;
  const crear = useMutation({
    meta: { exito: `Listo: ${etiquetaMin} en marcha.`, error: `No se pudo crear: ${etiquetaMin}.` },
    mutationFn: () => pedir<{ proyectoId: string }>(`/presupuestos/${presupuesto.id}/proyecto`, 'POST', { nombre: nombre.trim() || undefined, hitos: hitosParaEnviar(hitos) }),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      void queryClient.invalidateQueries({ queryKey: ['presupuesto', presupuesto.id] });
      navigate(`/proyectos/${r.proyectoId}`);
    },
  });
  useCambiosSinGuardar([nombre, hitosParaEnviar(hitos)], crear);
  return (
    <Modal abierto titulo={`Crear ${etiquetaMin}`} onCerrar={onCerrar}>
      <div className="space-y-4">
        <Campo etiqueta="Nombre">
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={200} />
        </Campo>
        <p className="text-sm text-fk-gris-texto">
          Monto acordado: <strong className="tabular-nums">{dinero(acordado, presupuesto.moneda)}</strong>
          {presupuesto.ivaModo === 'NO_INCLUYE' ? ' más IVA.' : ' (precio final).'}
        </p>
        {condicion && <Aviso tono="azul">{textoSinFormato(textoObservacion(condicion))}</Aviso>}
        <EditorPlan hitos={hitos} onCambiar={setHitos} montoAcordado={acordado} moneda={presupuesto.moneda} />
        <AlertaError error={crear.error} />
        <AccionesModal>
          <Boton variante="terciario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton onClick={() => crear.mutate()} cargando={crear.isPending} disabled={descuadre}>
            Crear {etiquetaMin}
          </Boton>
        </AccionesModal>
      </div>
    </Modal>
  );
}
