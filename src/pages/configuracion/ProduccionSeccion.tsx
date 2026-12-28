import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { EsqueletoCampos, EsqueletoLista, EsqueletoSeccion, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AlertaError, Aviso, Ayuda, Boton, Campo, Entrada, EntradaPassword, Tarjeta } from '@/components/ui';
import { cuit } from '@/lib/formato';
import type { Ambiente } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

interface Chequeo {
  id: string;
  titulo: string;
  ok: boolean;
  obligatorio: boolean;
  mensaje: string;
}

interface EstadoProduccion {
  ambiente: Ambiente;
  cuit: string;
  listo: boolean;
  chequeos: Chequeo[];
  puntosVenta: number[];
}

interface ResultadoPrueba {
  ok: boolean;
  resultados: Array<{ puntoVenta: number; ok: boolean; ultimoAutorizado?: number; error?: string }>;
}

export function ProduccionSeccion() {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { data, error } = useQuery({ queryKey: ['produccion'], queryFn: () => pedir<EstadoProduccion>('/configuracion/produccion') });
  const [prueba, setPrueba] = useState<ResultadoPrueba | null>(null);

  const probar = useMutation({
    meta: { error: 'No se pudo probar la conexión con ARCA.' },
    mutationFn: () => pedir<ResultadoPrueba>('/configuracion/produccion/probar', 'POST'),
    onSuccess: setPrueba,
  });

  if (error) return <AlertaError error={error} />;
  if (!data)
    return (
      <EsqueletoSeccion>
        <EsqueletoTarjeta>
          <EsqueletoLista filas={3} conImporte={false} />
        </EsqueletoTarjeta>
        <EsqueletoTarjeta>
          <EsqueletoCampos campos={1} className="" />
        </EsqueletoTarjeta>
      </EsqueletoSeccion>
    );
  const enProduccion = data.ambiente === 'PRODUCCION';

  return (
    <div className="space-y-4">
      {enProduccion ? (
        <Aviso tono="verde">La empresa emite en <strong>producción</strong>: los comprobantes tienen validez fiscal.</Aviso>
      ) : (
        <Aviso tono="azul">
          La empresa está en <strong>homologación</strong> (pruebas). Cuando todo esté listo, pasala a producción para emitir comprobantes
          válidos.
        </Aviso>
      )}

      <Tarjeta
        titulo="Chequeo previo"
        acciones={
          <Boton variante="terciario" cargando={probar.isPending} onClick={() => probar.mutate()}>
            Probar conexión con ARCA producción
          </Boton>
        }
      >
        <ul className="space-y-2 text-sm">
          {data.chequeos.map((c) => (
            <li key={c.id} className="flex gap-2">
              <span aria-hidden className={`mt-0.5 font-bold ${c.ok ? 'text-fk-ok-texto' : c.obligatorio ? 'text-fk-error-texto' : 'text-fk-pendiente-texto'}`}>
                {c.ok ? '✓' : c.obligatorio ? '✕' : '!'}
              </span>
              <span>
                <span className="font-medium">{c.titulo}</span>
                {!c.obligatorio && <span className="text-xs text-fk-gris-texto"> (aviso)</span>}
                <span className="block text-fk-gris-texto">{c.mensaje}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-fk-gris-texto">
          La prueba solo consulta a ARCA el último número autorizado de cada punto de venta: no emite nada.
        </p>
        <div className="mt-3 space-y-2">
          <AlertaError error={probar.error} />
          {prueba && (
            <Aviso tono={prueba.ok ? 'verde' : 'ambar'}>
              <ul className="space-y-0.5">
                {prueba.resultados.map((r) => (
                  <li key={r.puntoVenta}>
                    Punto de venta {String(r.puntoVenta).padStart(5, '0')}:{' '}
                    {r.ok ? `conexión correcta (último comprobante autorizado: ${r.ultimoAutorizado})` : r.error}
                  </li>
                ))}
              </ul>
            </Aviso>
          )}
        </div>
      </Tarjeta>

      <CuentaAfipSdk />

      <CambiarAmbiente
        estado={data}
        onCambio={() => {
          void queryClient.invalidateQueries();
          // La barra superior y la sesión muestran el ambiente: se recarga para que todo quede coherente.
          window.location.reload();
        }}
      />
    </div>
  );
}

interface EstadoClaveAfipSdk {
  cargada: boolean;
  final: string | null;
  cargadaEn: string | null;
}

/** La clave de la cuenta de AfipSDK de la empresa: se guarda cifrada y nunca vuelve al navegador. */
function CuentaAfipSdk() {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [clave, setClave] = useState('');
  const [cambiando, setCambiando] = useState(false);
  const { data } = useQuery({ queryKey: ['afip-sdk'], queryFn: () => pedir<EstadoClaveAfipSdk>('/configuracion/afip-sdk') });

  const alTerminar = () => {
    setClave('');
    setCambiando(false);
    void queryClient.invalidateQueries({ queryKey: ['afip-sdk'] });
    void queryClient.invalidateQueries({ queryKey: ['produccion'] });
  };
  const guardar = useMutation({
    meta: { exito: 'Clave de AfipSDK guardada.', error: 'No se pudo guardar la clave de AfipSDK.' },
    mutationFn: () => pedir<EstadoClaveAfipSdk>('/configuracion/afip-sdk', 'PUT', { clave: clave.trim() }),
    onSuccess: alTerminar,
  });
  const quitar = useMutation({
    meta: { exito: 'Clave de AfipSDK quitada.', error: 'No se pudo quitar la clave de AfipSDK.' },
    mutationFn: () => pedir<EstadoClaveAfipSdk>('/configuracion/afip-sdk', 'DELETE'),
    onSuccess: alTerminar,
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    guardar.mutate();
  }

  if (!data)
    return (
      <EsqueletoTarjeta>
        <EsqueletoCampos campos={1} className="" />
      </EsqueletoTarjeta>
    );
  const pedirClave = !data.cargada || cambiando;

  return (
    <Tarjeta
      titulo={
        <span className="inline-flex items-center gap-1.5">
          Cuenta de AfipSDK
          <Ayuda etiqueta="Cómo sacar la clave">
            <span className="block">1. Entrá a app.afipsdk.com y creá una cuenta a nombre de tu empresa. El plan gratis alcanza para un CUIT.</span>
            <span className="mt-1 block">2. En el panel de tu cuenta copiá el access token: esa es tu clave.</span>
            <span className="mt-1 block">3. Pegala acá y tocá Guardar.</span>
            <span className="mt-2 block text-fk-gris-texto">Faktia la guarda cifrada y nunca la vuelve a mostrar completa.</span>
          </Ayuda>
        </span>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-fk-gris-texto">
          Faktia se conecta con ARCA a través de AfipSDK. Cada empresa usa su propia cuenta de AfipSDK, a su nombre.
        </p>
        {data.cargada && !cambiando ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              Clave cargada{data.final ? (
                <>
                  , termina en <span className="font-mono">{data.final}</span>
                </>
              ) : null}
              .
            </p>
            <div className="flex gap-2">
              <Boton variante="destructivo" cargando={quitar.isPending} onClick={() => quitar.mutate()}>
                Quitar
              </Boton>
              <Boton variante="terciario" onClick={() => setCambiando(true)}>
                Cambiar clave
              </Boton>
            </div>
          </div>
        ) : null}
        {pedirClave && (
          <form onSubmit={enviar} className="space-y-4">
            <Campo etiqueta="Clave de AfipSDK (access token)" ayuda="La copiás del panel de tu cuenta en app.afipsdk.com." className="max-w-lg">
              <EntradaPassword value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="off" spellCheck={false} />
            </Campo>
            <AlertaError error={guardar.error ?? quitar.error} />
            <div className="flex justify-end gap-2">
              {cambiando && (
                <Boton variante="terciario" onClick={() => setCambiando(false)}>
                  Cancelar
                </Boton>
              )}
              <Boton type="submit" cargando={guardar.isPending} disabled={clave.trim().length < 16}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
        {!pedirClave && <AlertaError error={quitar.error} />}
      </div>
    </Tarjeta>
  );
}

function CambiarAmbiente({ estado, onCambio }: { estado: EstadoProduccion; onCambio: () => void }) {
  const { pedir } = useApi();
  const [confirmacion, setConfirmacion] = useState('');
  const aProduccion = estado.ambiente === 'HOMOLOGACION';

  const cambiar = useMutation({
    meta: { exito: aProduccion ? 'Producción activada: ya facturás con validez fiscal.' : 'Volviste a homologación.', error: aProduccion ? 'No se pudo activar producción.' : 'No se pudo volver a homologación.' },
    mutationFn: () =>
      pedir<EstadoProduccion>(`/configuracion/produccion/${aProduccion ? 'activar' : 'volver-a-homologacion'}`, 'POST', { cuit: confirmacion }),
    onSuccess: onCambio,
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    cambiar.mutate();
  }

  const coincide = confirmacion.replace(/\D/g, '') === estado.cuit;

  return (
    <Tarjeta titulo={aProduccion ? 'Pasar a producción' : 'Volver a homologación'}>
      <form onSubmit={enviar} className="space-y-4">
        {aProduccion ? (
          <p className="text-sm text-fk-gris-texto">
            Desde ese momento, cada comprobante que emitas <strong>es real</strong>: se informa a ARCA con tu CUIT y tiene validez fiscal
            (para anularlo hay que hacer una nota de crédito). Antes de activar se vuelve a probar la conexión.
          </p>
        ) : (
          <p className="text-sm text-fk-gris-texto">
            Para hacer pruebas otra vez. Los comprobantes ya emitidos en producción siguen siendo válidos y no cambian.
          </p>
        )}
        <Campo etiqueta={`Para confirmar, escribí el CUIT de la empresa (${cuit(estado.cuit)})`} className="max-w-sm">
          <Entrada value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} inputMode="numeric" autoComplete="off" />
        </Campo>
        <AlertaError error={cambiar.error} />
        <div className="flex justify-end">
          <Boton type="submit" variante={aProduccion ? 'destructivo' : 'terciario'} cargando={cambiar.isPending} disabled={!coincide || (aProduccion && !estado.listo)}>
            {aProduccion ? 'Pasar a producción' : 'Volver a homologación'}
          </Boton>
        </div>
        {aProduccion && !estado.listo && <p className="text-right text-xs text-fk-gris-texto">Completá los puntos marcados con ✕ para habilitarlo.</p>}
      </form>
    </Tarjeta>
  );
}
