import { useQuery } from '@tanstack/react-query';
import { useId, useMemo, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Truck, Users } from 'lucide-react';
import { AyudaTarjeta } from '@/components/AyudaTarjeta';
import { EsqueletoIndicadores, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AlertaError, ContenedorTabla, EncabezadoPagina, EtiquetaEstado, Tarjeta } from '@/components/ui';
import { cuit, dinero, documentoCliente, fecha, saldosTexto, VENCIDO } from '@/lib/formato';
import { useEmpresa } from '@/lib/modulos';
import type { CuentaCc, CuentasProveedores, Moneda, ResumenCc, TotalCc } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { ListaCuentas, type CuentaDeLista } from './ListaCuentas';

const DIAS_PROXIMOS = 15;
const MAX_PENDIENTES = 10;

const PESTANAS = [
  { id: 'clientes', texto: 'Clientes', icono: Users },
  { id: 'proveedores', texto: 'Proveedores', icono: Truck },
] as const;

/** Cuenta corriente: lo que te deben los clientes o, con el módulo de materiales, lo que les debés a los proveedores. */
export function CuentaCorrientePage() {
  const [params, setParams] = useSearchParams();
  const { tiene } = useEmpresa();
  const conProveedores = tiene('materiales');
  const pestana = conProveedores && params.get('ver') === 'proveedores' ? 'proveedores' : 'clientes';
  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Cuenta corriente" tituloEnBarra />
      {conProveedores && (
        <div role="tablist" aria-label="Cuenta corriente" className="flex gap-1 overflow-x-auto border-b border-fk-borde [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {PESTANAS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={pestana === x.id}
              onClick={() => setParams(x.id === 'clientes' ? {} : { ver: x.id }, { replace: true })}
              className={`-mb-px flex min-h-10 items-center gap-2 border-b-2 px-4 py-2 text-sm whitespace-nowrap transition-colors ${
                pestana === x.id ? 'border-fk-fiordo font-semibold text-fk-fiordo' : 'border-transparent font-medium text-fk-gris-texto hover:text-fk-grafito'
              }`}
            >
              <x.icono className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              {x.texto}
            </button>
          ))}
        </div>
      )}
      {pestana === 'clientes' ? <CuentasDeClientes /> : <CuentasDeProveedores />}
    </div>
  );
}

function CuentasDeClientes() {
  const { pedir } = useApi();
  const resumen = useQuery({
    queryKey: ['cuenta-corriente', 'resumen', DIAS_PROXIMOS],
    queryFn: () => pedir<ResumenCc>(`/cuenta-corriente/resumen?diasProximos=${DIAS_PROXIMOS}`),
  });
  const cuentas = useQuery({ queryKey: ['cuenta-corriente', 'cuentas'], queryFn: () => pedir<CuentaCc[]>('/cuenta-corriente/cuentas') });

  const datos = useMemo<DatosResumen | undefined>(() => {
    const r = resumen.data;
    if (!r) return undefined;
    const pendiente = (vencido: boolean) => (p: ResumenCc['vencidos'][number]) => ({
      id: `${p.id}-${p.certificacionId ?? ''}`,
      nombre: p.razonSocial,
      concepto: p.concepto,
      numero: p.numero,
      detalle: p.proyecto,
      moneda: p.moneda,
      pendiente: p.pendiente,
      fechaVencimiento: p.fechaVencimiento,
      vencido,
      ruta: `/cuenta-corriente/${p.clienteId}`,
    });
    return {
      total: r.porCobrar,
      ayuda: r.aCertificar?.length ? `Incluye ${saldosTexto(r.aCertificar)} que falta certificar.` : 'Suma de los saldos de todas las cuentas.',
      vencido: r.vencido,
      proximo: r.proximo,
      pendientes: [...r.vencidos.map(pendiente(true)), ...r.proximos.map(pendiente(false))],
    };
  }, [resumen.data]);

  const lista = useMemo(
    () =>
      cuentas.data?.map<CuentaDeLista>((c) => ({
        id: c.clienteId,
        nombre: c.razonSocial,
        documento: documentoCliente(c),
        numeroDocumento: c.numeroDocumento,
        activo: c.activo,
        saldos: c.saldos,
        proximoVencimiento: c.proximoVencimiento,
        vencido: c.vencido,
        ruta: `/cuenta-corriente/${c.clienteId}`,
      })),
    [cuentas.data],
  );

  return (
    <>
      <Resumen datos={datos} error={resumen.error} textos={{ total: 'Por cobrar', columna: 'Cliente', resto: 'El resto está en la cuenta de cada cliente.' }} />
      <ListaCuentas cuentas={lista} error={cuentas.error} textos={{ columna: 'Cliente', plural: 'clientes' }} />
    </>
  );
}

function CuentasDeProveedores() {
  const { pedir } = useApi();
  const { data, error } = useQuery({ queryKey: ['cuenta-corriente', 'proveedores'], queryFn: () => pedir<CuentasProveedores>('/cuenta-corriente/proveedores') });

  const datos = useMemo<DatosResumen | undefined>(() => {
    const r = data?.resumen;
    if (!r) return undefined;
    const pendiente = (vencido: boolean) => (p: CuentasProveedores['resumen']['vencidos'][number]) => ({
      id: p.id,
      nombre: p.proveedor,
      concepto: p.concepto,
      numero: p.numero,
      moneda: p.moneda,
      pendiente: p.pendiente,
      fechaVencimiento: p.fechaVencimiento,
      vencido,
      ruta: `/cuenta-corriente/proveedores/${p.proveedorId}`,
    });
    return {
      total: r.porPagar,
      ayuda: 'Lo que les debés a tus proveedores.',
      vencido: r.vencido,
      proximo: r.proximo,
      pendientes: [...r.vencidos.map(pendiente(true)), ...r.proximos.map(pendiente(false))],
    };
  }, [data]);

  const lista = useMemo(
    () =>
      data?.cuentas.map<CuentaDeLista>((c) => ({
        id: c.proveedorId,
        nombre: c.nombre,
        documento: c.cuit ? `CUIT ${cuit(c.cuit)}` : '',
        numeroDocumento: c.cuit ?? '',
        activo: c.activo,
        saldos: c.saldos,
        proximoVencimiento: c.proximoVencimiento,
        vencido: c.vencido,
        ruta: `/cuenta-corriente/proveedores/${c.proveedorId}`,
      })),
    [data],
  );

  // Las dos partes salen del mismo pedido: un solo error.
  if (error) return <AlertaError error={error} />;
  return (
    <>
      <Resumen datos={datos} textos={{ total: 'Por pagar', columna: 'Proveedor', resto: 'El resto está en la cuenta de cada proveedor.' }} />
      <ListaCuentas cuentas={lista} textos={{ columna: 'Proveedor', plural: 'proveedores' }} />
    </>
  );
}

interface PendienteResumen {
  id: string;
  nombre: string;
  concepto: string;
  numero: string | null;
  detalle?: string | null;
  moneda: Moneda;
  pendiente: string;
  fechaVencimiento: string;
  vencido: boolean;
  ruta: string;
}

interface DatosResumen {
  total: TotalCc[];
  ayuda: string;
  vencido: TotalCc[];
  proximo: TotalCc[];
  /** Primero los vencidos. */
  pendientes: PendienteResumen[];
}

/** Los tres números de arriba y la lista de lo vencido y por vencer. */
function Resumen({ datos, error, textos }: { datos?: DatosResumen; error?: unknown; textos: { total: string; columna: string; resto: string } }) {
  const navigate = useNavigate();
  if (error) return <AlertaError error={error} />;
  if (!datos)
    return (
      <>
        <EsqueletoIndicadores cantidad={3} className="sm:grid-cols-3" />
        <EsqueletoTarjeta>
          <EsqueletoTabla columnas={4} numericas={[3]} filas={3} />
        </EsqueletoTarjeta>
      </>
    );
  const { pendientes } = datos;
  return (
    <>
      <div className="fk-aparecer grid gap-4 sm:grid-cols-3">
        <Indicador titulo={textos.total} valor={saldosTexto(datos.total)} ayuda={datos.ayuda} />
        <Indicador titulo="Vencido" valor={saldosTexto(datos.vencido)} alerta={pendientes.some((p) => p.vencido)} />
        <Indicador titulo={`Vence en ${DIAS_PROXIMOS} días`} valor={saldosTexto(datos.proximo)} />
      </div>
      {pendientes.length > 0 && (
        <Tarjeta titulo="Vencidos y por vencer" className="fk-aparecer">
          <ContenedorTabla>
            <table className="fk-tabla">
              <thead>
                <tr>
                  <th>{textos.columna}</th>
                  <th>Comprobante</th>
                  <th data-movil="meta">Vencimiento</th>
                  <th className="fk-num">Pendiente</th>
                </tr>
              </thead>
              <tbody>
                {pendientes.slice(0, MAX_PENDIENTES).map((p) => (
                  <tr key={p.id} onClick={() => navigate(p.ruta)} data-tooltip="Click para ver la cuenta" className="cursor-pointer transition-colors hover:bg-fk-niebla/50">
                    <td className="font-medium text-fk-fiordo">{p.nombre}</td>
                    <td>
                      {p.concepto} <span className="tabular-nums">{p.numero ?? ''}</span>
                      {p.detalle && <span className="block text-xs text-fk-gris-texto">{p.detalle}</span>}
                    </td>
                    <td className="whitespace-nowrap tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        {fecha(p.fechaVencimiento)}
                        {p.vencido && <EtiquetaEstado estado={VENCIDO} />}
                      </span>
                    </td>
                    <td className="fk-num whitespace-nowrap">{dinero(p.pendiente, p.moneda)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ContenedorTabla>
          {pendientes.length > MAX_PENDIENTES && (
            <p className="mt-4 text-sm text-fk-gris-texto">
              Se muestran {MAX_PENDIENTES} de {pendientes.length}. {textos.resto}
            </p>
          )}
        </Tarjeta>
      )}
    </>
  );
}

/** Número grande con su título, para el resumen de arriba. */
export function Indicador({
  titulo,
  valor,
  ayuda,
  alerta,
  ayudaAlerta,
}: {
  titulo: string;
  valor: ReactNode;
  ayuda?: string;
  alerta?: boolean;
  /** La ayuda en rojo (ej.: "$ X vencido" debajo de lo que falta cobrar). */
  ayudaAlerta?: boolean;
}) {
  const id = useId();
  return (
    <section data-tarjeta={id} className="relative rounded-fk border border-fk-borde bg-fk-blanco px-5 py-4">
      <AyudaTarjeta id={id} />
      <h2 className="fk-etiqueta">{titulo}</h2>
      <p className={`mt-2 text-xl font-semibold tabular-nums ${alerta ? 'text-fk-error-texto' : 'text-fk-fiordo'}`}>{valor}</p>
      {ayuda && <p className={`mt-1 text-xs ${ayudaAlerta ? 'font-semibold text-fk-error-texto' : 'text-fk-gris-texto'}`}>{ayuda}</p>}
    </section>
  );
}
