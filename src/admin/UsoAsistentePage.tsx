import { useQuery } from '@tanstack/react-query';
import { EsqueletoIndicadores, EsqueletoTabla, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AlertaError, ContenedorTabla, EncabezadoPagina, Tarjeta, Vacio } from '@/components/ui';
import { fecha } from '@/lib/formato';
import { Indicador } from '../pages/cuenta-corriente/CuentaCorrientePage';
import { useApiAdmin } from './contexto';

interface Gasto {
  claudeConfigurado: boolean;
  modelo: string;
  tope: string;
  gastado: string;
  restante: string;
  enGratis: boolean;
  consultas: { claude: number; gemini: number };
  consultasRestantes: number | null;
  reinicio: string;
}

interface Uso {
  total: number;
  errores: number;
  empresas: number;
  porDia: Array<{ fecha: string; claude: number; gemini: number; errores: number; costoUsd: string }>;
  porEmpresa: Array<{ tenantId: string; empresa: string; consultas: number; claude: number; gemini: number; errores: number; costoUsd: string }>;
  porTema: Array<{ tema: string; consultas: number }>;
}

/** Dólares con los decimales que hagan falta: las consultas cuestan fracciones de centavo. */
const usd = (v: string | number, decimales = 4) =>
  `US$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: decimales })}`;

/**
 * Uso del asistente en el mes: cuánto se gastó en Claude contra el tope (y cuánto falta para que pase a
 * contestar Gemini gratis), y quién lo usa, cuándo y para qué.
 */
export function UsoAsistentePage() {
  const { pedir } = useApiAdmin();
  const { data, error } = useQuery({ queryKey: ['admin', 'consumo-asistente'], queryFn: () => pedir<{ gasto: Gasto; uso: Uso }>('/consumo-asistente') });

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo="Uso del asistente" tituloEnBarra />
      {error ? (
        <AlertaError error={error} />
      ) : !data ? (
        <>
          <EsqueletoTarjeta>
            <div className="h-16" />
          </EsqueletoTarjeta>
          <EsqueletoIndicadores cantidad={4} className="sm:grid-cols-4" />
          <EsqueletoTarjeta>
            <EsqueletoTabla columnas={5} numericas={[1, 2, 3, 4]} />
          </EsqueletoTarjeta>
        </>
      ) : (
        <>
          <MedidorGasto gasto={data.gasto} />

          <div className="grid gap-4 sm:grid-cols-4">
            <Indicador titulo="Consultas del mes" valor={data.uso.total.toLocaleString('es-AR')} ayuda={`De ${data.uso.empresas} ${data.uso.empresas === 1 ? 'empresa' : 'empresas'}.`} />
            <Indicador titulo="Contestó Claude" valor={data.gasto.consultas.claude.toLocaleString('es-AR')} ayuda={`Gastado: ${usd(data.gasto.gastado)}.`} />
            <Indicador titulo="Contestó Gemini" valor={data.gasto.consultas.gemini.toLocaleString('es-AR')} ayuda="Gratis." />
            <Indicador
              titulo="Fallaron"
              valor={data.uso.errores.toLocaleString('es-AR')}
              alerta={data.uso.errores > 0}
              ayuda={data.uso.total ? `${Math.round((data.uso.errores / data.uso.total) * 100)}% de las consultas.` : undefined}
            />
          </div>

          <PorDia dias={data.uso.porDia} />

          <div className="grid items-start gap-6 xl:grid-cols-3">
            <Tarjeta titulo="Por empresa" className="xl:col-span-2">
              {data.uso.porEmpresa.length === 0 ? (
                <Vacio>Este mes todavía nadie usó el asistente.</Vacio>
              ) : (
                <ContenedorTabla>
                  <table className="fk-tabla">
                    <thead>
                      <tr>
                        <th data-movil="titulo">Empresa</th>
                        <th className="fk-num" data-movil="monto">
                          Consultas
                        </th>
                        <th className="fk-num">Claude</th>
                        <th className="fk-num">Gemini</th>
                        <th className="fk-num">Fallaron</th>
                        <th className="fk-num">Costo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.uso.porEmpresa.map((e) => (
                        <tr key={e.tenantId}>
                          <td className="font-medium">{e.empresa}</td>
                          <td className="fk-num font-medium">{e.consultas}</td>
                          <td className="fk-num">{e.claude}</td>
                          <td className="fk-num">{e.gemini}</td>
                          <td className={`fk-num ${e.errores ? 'text-fk-error-texto' : ''}`}>{e.errores}</td>
                          <td className="fk-num whitespace-nowrap">{usd(e.costoUsd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ContenedorTabla>
              )}
            </Tarjeta>

            <Tarjeta titulo="Qué preguntan">
              {data.uso.porTema.length === 0 ? (
                <Vacio>Sin consultas este mes.</Vacio>
              ) : (
                <ul className="space-y-2.5">
                  {data.uso.porTema.slice(0, 12).map((t) => (
                    <li key={t.tema} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate text-fk-grafito">{t.tema.replaceAll('_', ' ')}</span>
                        <span className="font-medium tabular-nums text-fk-fiordo">{t.consultas}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-fk-niebla">
                        <div className="h-full rounded-full bg-fk-fiordo" style={{ width: `${(t.consultas / data.uso.porTema[0].consultas) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Tarjeta>
          </div>
        </>
      )}
    </div>
  );
}

/** Cuánto del tope del mes ya se gastó en Claude y qué pasa cuando se llega. */
function MedidorGasto({ gasto }: { gasto: Gasto }) {
  const proporcion = Math.min(1, Number(gasto.gastado) / Math.max(Number(gasto.tope), 0.0001));
  const color = gasto.enGratis ? 'bg-fk-error-texto' : proporcion >= 0.8 ? 'bg-fk-terracota' : 'bg-fk-fiordo';
  const vuelve = fecha(gasto.reinicio);

  let estado: string;
  if (!gasto.claudeConfigurado) estado = 'Claude no está configurado (falta ANTHROPIC_API_KEY): contesta siempre Gemini, gratis.';
  else if (gasto.enGratis) estado = `Se llegó al tope: contesta Gemini, gratis, hasta el ${vuelve}.`;
  else
    estado = `Faltan ${usd(gasto.restante)} para pasar a Gemini${gasto.consultasRestantes !== null ? `: alcanza para unas ${gasto.consultasRestantes.toLocaleString('es-AR')} consultas más` : ''}. El tope vuelve a cero el ${vuelve}.`;

  return (
    <Tarjeta titulo="Gasto en Claude este mes">
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-2xl font-semibold tabular-nums text-fk-fiordo">
            {usd(gasto.gastado)} <span className="text-base font-normal text-fk-gris-texto">de {usd(gasto.tope, 2)}</span>
          </p>
          <p className="text-sm text-fk-gris-texto">{gasto.claudeConfigurado ? gasto.modelo : 'Sin Claude'}</p>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-fk-niebla"
          role="progressbar"
          aria-label="Gasto del mes contra el tope"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(proporcion * 100)}
        >
          <div className={`h-full rounded-full ${color}`} style={{ width: `${proporcion * 100}%` }} />
        </div>
        <p className={`text-sm ${gasto.enGratis ? 'font-medium text-fk-error-texto' : 'text-fk-gris-texto'}`}>{estado}</p>
      </div>
    </Tarjeta>
  );
}

/** Consultas de cada día del mes, con quién contestó. */
function PorDia({ dias }: { dias: Uso['porDia'] }) {
  const maximo = Math.max(1, ...dias.map((d) => d.claude + d.gemini + d.errores));
  return (
    <Tarjeta titulo="Día por día">
      {dias.length === 0 ? (
        <Vacio>Este mes todavía no hubo consultas.</Vacio>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-4 text-xs text-fk-gris-texto">
            <Referencia color="bg-fk-fiordo" texto="Claude" />
            <Referencia color="bg-fk-gris-texto/40" texto="Gemini" />
            <Referencia color="bg-fk-error-texto" texto="Fallaron" />
          </div>
          <ul className="space-y-1.5">
            {dias.map((d) => {
              const total = d.claude + d.gemini + d.errores;
              return (
                <li key={d.fecha} className="grid grid-cols-[5.5rem_1fr_3rem_6.5rem] items-center gap-3 text-sm">
                  <span className="tabular-nums text-fk-gris-texto">{fecha(d.fecha)}</span>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-fk-niebla" data-tooltip={`Claude ${d.claude} · Gemini ${d.gemini} · Fallaron ${d.errores}`}>
                    <div className="bg-fk-fiordo" style={{ width: `${(d.claude / maximo) * 100}%` }} />
                    <div className="bg-fk-gris-texto/40" style={{ width: `${(d.gemini / maximo) * 100}%` }} />
                    <div className="bg-fk-error-texto" style={{ width: `${(d.errores / maximo) * 100}%` }} />
                  </div>
                  <span className="text-right font-medium tabular-nums text-fk-fiordo">{total}</span>
                  <span className="text-right tabular-nums text-fk-gris-texto">{usd(d.costoUsd)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Tarjeta>
  );
}

function Referencia({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-hidden />
      {texto}
    </span>
  );
}
