import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { EsqueletoCampos, EsqueletoLista, EsqueletoSeccion, EsqueletoTarjeta } from '@/components/Esqueletos';
import { AccionesModal, AlertaError, Aviso, Boton, Campo, Entrada, Etiqueta, Modal, Selector, Tarjeta, Vacio } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { fechaHora, ORIGENES, SCOPES } from '@/lib/formato';
import type { Integracion, OrigenItem, Scope } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { URL_DOCS } from './WebhooksSeccion';
import { confirmar } from '@/lib/confirmar';

export function IntegracionesSeccion() {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [claveNueva, setClaveNueva] = useState<{ nombre: string; clave: string } | null>(null);
  const { data, error } = useQuery({ queryKey: ['integraciones'], queryFn: () => pedir<Integracion[]>('/integraciones') });

  const revocar = useMutation({
    meta: { exito: 'Integración revocada.', error: 'No se pudo revocar la integración.' },
    mutationFn: (i: Integracion) => pedir<Integracion>(`/integraciones/${i.id}`, 'DELETE'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['integraciones'] }),
  });

  if (error) return <AlertaError error={error} />;
  if (!data)
    return (
      <EsqueletoSeccion>
        <EsqueletoTarjeta>
          <EsqueletoLista filas={3} conImporte={false} />
        </EsqueletoTarjeta>
        <EsqueletoTarjeta>
          <EsqueletoCampos campos={2} />
        </EsqueletoTarjeta>
      </EsqueletoSeccion>
    );

  return (
    <div className="space-y-4">
      <Tarjeta titulo="Sistemas integrados">
        <p className="mb-3 text-sm text-fk-gris-texto">
          Cada sistema que se conecta con Faktia (un ERP, un time tracker, una tienda) usa su propia API key.
          Qué puede hacer cada permiso y cómo usar la API está en la{' '}
          <a href={URL_DOCS} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
            documentación de la API
          </a>
          .
        </p>
        {data.length === 0 ? (
          <Vacio>Todavía no hay integraciones.</Vacio>
        ) : (
          <ul className="divide-y divide-fk-borde text-sm">
            {data.map((i) => (
              <li key={i.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="space-y-1">
                  <p className="font-medium">
                    {i.nombre}
                    {i.revocadaEn && <Etiqueta className="ml-2">Revocada</Etiqueta>}
                  </p>
                  <p className="font-mono text-xs text-fk-gris-texto">{i.keyPrefijo}_…</p>
                  <p className="text-xs text-fk-gris-texto">
                    {ORIGENES[i.origen]} · {i.scopes.map((s) => SCOPES[s] ?? s).join(' · ')}
                  </p>
                  <p className="text-xs text-fk-gris-texto">
                    Creada {fechaHora(i.createdAt)} · último uso {fechaHora(i.ultimoUsoEn)}
                  </p>
                </div>
                {!i.revocadaEn && (
                  <Boton
                    variante="destructivo"
                    cargando={revocar.isPending && revocar.variables?.id === i.id}
                    onClick={async () => {
                      if (await confirmar({ titulo: '¿Revocar la API key?', mensaje: `"${i.nombre}" deja de poder conectarse con Faktia. No se puede deshacer.`, accion: 'Revocar', peligro: true })) revocar.mutate(i);
                    }}
                  >
                    Revocar
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3">
          <AlertaError error={revocar.error} />
        </div>
      </Tarjeta>
      <NuevaIntegracion onCreada={(nombre, clave) => setClaveNueva({ nombre, clave })} />
      <Modal abierto={claveNueva !== null} titulo="API key creada" onCerrar={() => setClaveNueva(null)}>
        {claveNueva && <ClaveUnaVez nombre={claveNueva.nombre} clave={claveNueva.clave} onListo={() => setClaveNueva(null)} />}
      </Modal>
    </div>
  );
}

function ClaveUnaVez({ nombre, clave, onListo }: { nombre: string; clave: string; onListo: () => void }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <div className="space-y-4 text-sm">
      <Aviso>
        Copiá la clave de <strong>{nombre}</strong> ahora: por seguridad no se vuelve a mostrar. Si la perdés, revocala y creá otra.
      </Aviso>
      <div className="flex gap-2">
        <Entrada readOnly value={clave} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
        <Boton
          variante="terciario"
          onClick={async () => {
            await navigator.clipboard.writeText(clave);
            setCopiada(true);
          }}
        >
          {copiada ? 'Copiada' : 'Copiar'}
        </Boton>
      </div>
      <p className="text-fk-gris-texto">
        Se configura del lado del otro sistema (nunca en un navegador), junto con la URL de la API de Faktia, terminada en{' '}
        <code>/api</code>.
      </p>
      <AccionesModal>
        <Boton onClick={onListo}>Listo, ya la guardé</Boton>
      </AccionesModal>
    </div>
  );
}

function NuevaIntegracion({ onCreada }: { onCreada: (nombre: string, clave: string) => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState('');
  const [origen, setOrigen] = useState<OrigenItem>('API');
  const [scopes, setScopes] = useState<Scope[]>(['items:write', 'comprobantes:write', 'comprobantes:read']);

  const crear = useMutation({
    meta: { exito: 'Integración creada.', error: 'No se pudo crear la integración.' },
    mutationFn: () => pedir<{ integracion: Integracion; clave: string }>('/integraciones', 'POST', { nombre: nombre.trim(), origen, scopes }),
    onSuccess: (r) => {
      setNombre('');
      void queryClient.invalidateQueries({ queryKey: ['integraciones'] });
      onCreada(r.integracion.nombre, r.clave);
    },
  });
  useCambiosSinGuardar([nombre, origen, scopes], crear);

  function alternar(s: Scope) {
    setScopes((actual) => (actual.includes(s) ? actual.filter((x) => x !== s) : [...actual, s]));
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    crear.mutate();
  }

  return (
    <Tarjeta titulo="Nueva integración">
      <form onSubmit={enviar} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre">
            <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="ERP, tienda, time tracker…" required maxLength={100} />
          </Campo>
          <Campo etiqueta="Origen de sus datos">
            <Selector value={origen} onChange={(e) => setOrigen(e.target.value as OrigenItem)}>
              <option value="API">{ORIGENES.API}</option>
              <option value="TRACKER">{ORIGENES.TRACKER}</option>
            </Selector>
          </Campo>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-[13px] font-semibold text-fk-grafito">Permisos</legend>
          {(Object.keys(SCOPES) as Scope[]).map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={scopes.includes(s)} onChange={() => alternar(s)} />
              {SCOPES[s]}
            </label>
          ))}
          <p className="text-xs text-fk-gris-texto">Para facturar desde el otro sistema hacen falta los tres de ítems y comprobantes.</p>
        </fieldset>
        <AlertaError error={crear.error} />
        <div className="flex justify-end">
          <Boton type="submit" cargando={crear.isPending} disabled={!scopes.length}>
            Crear API key
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
