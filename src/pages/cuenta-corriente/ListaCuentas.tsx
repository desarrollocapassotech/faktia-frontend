import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { EsqueletoTabla } from '@/components/Esqueletos';
import { AlertaError, BotonIcono, ContenedorTabla, Entrada, Etiqueta, EtiquetaEstado, FiltrosMovil, Tarjeta, TituloOrdenable, Vacio } from '@/components/ui';
import { hayParaFiltrar } from '@/lib/filtros';
import { dinero, fecha, normalizarBusqueda, VENCIDO } from '@/lib/formato';
import { useOrdenColumna, type OrdenDir } from '@/lib/orden';
import { guardar, leer } from '@/lib/storage';
import type { Moneda } from '@/lib/tipos';

/** La cuenta de un cliente o de un proveedor, para el listado. */
export interface CuentaDeLista {
  id: string;
  nombre: string;
  /** Como se muestra debajo del nombre. */
  documento: string;
  /** Solo el número, para buscar. */
  numeroDocumento: string;
  activo: boolean;
  saldos: Array<{ moneda: Moneda; saldo: string }>;
  proximoVencimiento: string | null;
  vencido: boolean;
  ruta: string;
}

/** La elección queda guardada en este dispositivo para la próxima vez. */
const CLAVE_SOLO_CON_SALDO = 'faktia.cuentas.soloConSaldo';

type OrdenCuentas = 'nombre' | 'vencimiento' | `saldo-${Moneda}`;

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
const saldoEn = (c: CuentaDeLista, moneda: Moneda) => Number(c.saldos.find((s) => s.moneda === moneda)?.saldo ?? 0);
const tieneSaldo = (c: CuentaDeLista) => c.saldos.some((s) => Number(s.saldo) !== 0);

/**
 * Sin columna elegida (como en Vialto): primero el vencimiento más viejo y al final las cuentas sin
 * vencimiento; a igual vencimiento, las de más saldo; después, por nombre.
 */
function ordenarCuentas(lista: CuentaDeLista[], orden: { por: OrdenCuentas; dir: OrdenDir } | null, monedas: Moneda[]): CuentaDeLista[] {
  const porNombre = (a: CuentaDeLista, b: CuentaDeLista) => collator.compare(a.nombre, b.nombre);
  const porSaldos = (a: CuentaDeLista, b: CuentaDeLista, signo: number) => {
    for (const m of monedas) {
      const d = saldoEn(a, m) - saldoEn(b, m);
      if (d !== 0) return signo * d;
    }
    return porNombre(a, b);
  };
  const porVencimiento = (a: CuentaDeLista, b: CuentaDeLista, signo: number) => {
    if (a.proximoVencimiento === b.proximoVencimiento) return 0;
    if (!a.proximoVencimiento) return 1;
    if (!b.proximoVencimiento) return -1;
    return signo * a.proximoVencimiento.localeCompare(b.proximoVencimiento);
  };
  return [...lista].sort((a, b) => {
    if (!orden) return porVencimiento(a, b, 1) || porSaldos(a, b, -1);
    const signo = orden.dir === 'asc' ? 1 : -1;
    if (orden.por === 'nombre') return signo * porNombre(a, b);
    if (orden.por === 'vencimiento') return porVencimiento(a, b, signo) || porNombre(a, b);
    const moneda = orden.por.slice(6) as Moneda;
    return signo * (saldoEn(a, moneda) - saldoEn(b, moneda)) || porNombre(a, b);
  });
}

/** Las cuentas con su saldo por moneda: buscador, "Solo con saldo" y orden por columna. */
export function ListaCuentas({
  cuentas,
  error,
  textos,
}: {
  cuentas?: CuentaDeLista[];
  error?: unknown;
  textos: { columna: string; plural: string };
}) {
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState('');
  const [verSoloConSaldo, setVerSoloConSaldo] = useState(() => leer(CLAVE_SOLO_CON_SALDO) !== 'no');
  const setSoloConSaldo = (solo: boolean) => {
    setVerSoloConSaldo(solo);
    guardar(CLAVE_SOLO_CON_SALDO, solo ? 'si' : 'no');
  };
  const busquedaDiferida = useDeferredValue(busqueda.trim());

  // Con pocas cuentas se ven todas, sin filtros. "Solo con saldo" aparece si algunas tienen y otras no.
  const conBusqueda = hayParaFiltrar(cuentas?.length);
  const conFiltroSaldo = conBusqueda && (cuentas ?? []).some(tieneSaldo) && (cuentas ?? []).some((c) => !tieneSaldo(c));
  const soloConSaldo = conFiltroSaldo && verSoloConSaldo;
  const q = conBusqueda ? normalizarBusqueda(busquedaDiferida) : '';

  // Una columna de saldo por moneda, nunca sumadas. Pesos primero.
  const monedas = useMemo<Moneda[]>(() => {
    const presentes = new Set((cuentas ?? []).flatMap((c) => c.saldos.map((s) => s.moneda)));
    return presentes.has('USD') ? ['ARS', 'USD'] : ['ARS'];
  }, [cuentas]);

  const { orden, ordenColumna } = useOrdenColumna<OrdenCuentas>(undefined, { vencimiento: 'fecha', 'saldo-ARS': 'numero', 'saldo-USD': 'numero' });
  const visibles = useMemo(() => {
    const numero = q.replace(/[-.\s]/g, '');
    const filtradas = (cuentas ?? []).filter(
      (c) => (!soloConSaldo || tieneSaldo(c)) && (!q || normalizarBusqueda(c.nombre).includes(q) || (numero !== '' && c.numeroDocumento.includes(numero))),
    );
    return ordenarCuentas(filtradas, orden, monedas);
  }, [cuentas, soloConSaldo, q, orden, monedas]);

  return (
    <Tarjeta
      titulo="Cuentas"
      filtros={
        <>
          {conBusqueda && (
            <Entrada type="search" placeholder="Buscar por nombre o documento" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="max-w-sm max-sm:min-w-0 max-sm:flex-1" />
          )}
          {conFiltroSaldo && (
            <>
              <FiltrosMovil grupos={[{ tipo: 'interruptor', etiqueta: 'Solo con saldo', activo: soloConSaldo, onCambiar: setSoloConSaldo }]} />
              <label className="flex items-center gap-2 text-sm whitespace-nowrap text-fk-gris-texto max-sm:hidden">
                <input type="checkbox" checked={soloConSaldo} onChange={(e) => setSoloConSaldo(e.target.checked)} />
                Solo con saldo
              </label>
            </>
          )}
        </>
      }
    >
      {error ? (
        <AlertaError error={error} />
      ) : !cuentas ? (
        <EsqueletoTabla columnas={4} numericas={[1]} />
      ) : visibles.length === 0 ? (
        <Vacio>{q ? `No hay ${textos.plural} que coincidan con la búsqueda.` : `Todavía no cargaste ${textos.plural}.`}</Vacio>
      ) : (
        <ContenedorTabla>
          <table className="fk-tabla">
            <thead>
              <tr>
                <th>
                  <TituloOrdenable titulo={textos.columna} orden={ordenColumna('nombre')} />
                </th>
                {monedas.map((m, i) => (
                  <th key={m} className="fk-num" data-movil={i === 0 ? 'monto' : 'detalle'}>
                    <TituloOrdenable titulo={`Saldo ${m === 'ARS' ? 'pesos' : 'dólares'}`} orden={ordenColumna(`saldo-${m}`)} />
                  </th>
                ))}
                <th data-movil="detalle" data-etiqueta-movil="Vence">
                  <TituloOrdenable titulo="Próximo vencimiento" orden={ordenColumna('vencimiento')} />
                </th>
                {/* En celular la cuenta se abre tocando la tarjeta. */}
                <th className="text-right" data-movil="oculto">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => (
                <tr key={c.id} onClick={() => navigate(c.ruta)} data-tooltip="Click para ver la cuenta" className="cursor-pointer transition-colors hover:bg-fk-niebla/50">
                  <td>
                    <Link to={c.ruta} onClick={(e) => e.stopPropagation()} className="font-medium text-fk-fiordo underline-offset-2 hover:underline">
                      {c.nombre}
                    </Link>
                    {!c.activo && <Etiqueta className="ml-2">Inactivo</Etiqueta>}
                    <span className="block text-xs text-fk-gris-texto tabular-nums">{c.documento}</span>
                  </td>
                  {monedas.map((m) => {
                    const saldo = saldoEn(c, m);
                    return (
                      <td key={m} className={`fk-num whitespace-nowrap ${saldo === 0 ? 'text-fk-gris-texto' : saldo < 0 ? 'text-fk-ok-texto' : 'font-medium'}`}>
                        {dinero(saldo, m)}
                      </td>
                    );
                  })}
                  <td className="whitespace-nowrap tabular-nums">
                    {c.proximoVencimiento ? (
                      <span className="inline-flex items-center gap-2">
                        {fecha(c.proximoVencimiento)}
                        {c.vencido && <EtiquetaEstado estado={VENCIDO} />}
                      </span>
                    ) : (
                      <span className="text-fk-gris-texto">—</span>
                    )}
                  </td>
                  <td className="py-1" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      <BotonIcono etiqueta="Ver cuenta" icono={Wallet} onClick={() => navigate(c.ruta)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ContenedorTabla>
      )}
    </Tarjeta>
  );
}
