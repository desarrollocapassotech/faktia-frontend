import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { AccionesModal, AlertaError, Boton, Campo, Entrada, EntradaNumero, Modal, Selector, SelectorBuscable } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { useEmpresa } from '@/lib/modulos';
import type { Moneda, ProyectoResumen } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';
import { SelectorCliente } from '../clientes/SelectorCliente';

/** Elegir una obra (o como la llame la empresa), buscándola, o crearla ahí mismo. Con `clienteId`, solo las de ese cliente. */
export function SelectorProyecto({ value, onChange, clienteId, moneda }: { value: string; onChange: (id: string) => void; clienteId?: string; moneda?: Moneda }) {
  const { pedir } = useApi();
  const { etiqueta, etiquetaMin } = useEmpresa();
  const filtro = clienteId ? `clienteId=${clienteId}` : '';
  const proyectos = useQuery({ queryKey: ['proyectos', filtro], queryFn: () => pedir<ProyectoResumen[]>(`/proyectos${filtro && `?${filtro}`}`) });
  const [alta, setAlta] = useState<string | null>(null);
  const [creado, setCreado] = useState<{ value: string; label: string } | null>(null);
  const opciones = useMemo(() => {
    const lista = (proyectos.data ?? []).map((p) => ({ value: p.id, label: clienteId ? p.nombre : `${p.nombre} · ${p.cliente.razonSocial}` }));
    return creado && !lista.some((o) => o.value === creado.value) ? [...lista, creado] : lista;
  }, [proyectos.data, clienteId, creado]);
  return (
    <>
      <SelectorBuscable
        value={value}
        onChange={onChange}
        opciones={opciones}
        placeholder={`Sin ${etiquetaMin}`}
        placeholderBusqueda={`Buscar ${etiquetaMin}…`}
        aria-label={etiqueta}
        onCrear={setAlta}
        textoCrear={`Nueva ${etiquetaMin}`}
      />
      {alta !== null && (
        <NuevoProyectoModal
          nombreInicial={alta}
          clienteId={clienteId}
          moneda={moneda}
          onCerrar={() => setAlta(null)}
          onCreado={(id, nombre) => {
            setCreado({ value: id, label: nombre });
            onChange(id);
            setAlta(null);
          }}
        />
      )}
    </>
  );
}

/** Alta rápida, con lo mínimo: el plan de pagos y el resto se cargan después, en su pantalla. */
function NuevoProyectoModal({
  nombreInicial,
  clienteId: clienteFijo,
  moneda: monedaFija,
  onCerrar,
  onCreado,
}: {
  nombreInicial: string;
  clienteId?: string;
  moneda?: Moneda;
  onCerrar: () => void;
  onCreado: (id: string, nombre: string) => void;
}) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { etiquetaMin } = useEmpresa();
  const [clienteId, setClienteId] = useState(clienteFijo ?? '');
  const [moneda, setMoneda] = useState<Moneda>(monedaFija ?? 'ARS');
  const [nombre, setNombre] = useState(nombreInicial);
  const [montoAcordado, setMontoAcordado] = useState('');
  const crear = useMutation({
    meta: { error: `No se pudo crear: ${etiquetaMin}.` },
    mutationFn: () =>
      pedir<{ id: string }>('/proyectos', 'POST', {
        clienteId,
        nombre: nombre.trim(),
        moneda,
        montoAcordado: montoAcordado ? Number(montoAcordado).toFixed(2) : null,
        hitos: [],
      }),
    onSuccess: (p) => {
      void queryClient.invalidateQueries({ queryKey: ['proyectos'] });
      onCreado(p.id, nombre.trim());
    },
  });
  useCambiosSinGuardar([clienteId, moneda, nombre, montoAcordado], crear);
  return (
    <Modal abierto titulo={`Nueva ${etiquetaMin}`} onCerrar={onCerrar}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          crear.mutate();
        }}
      >
        {!clienteFijo && (
          <Campo etiqueta="Cliente">
            <SelectorCliente value={clienteId} onChange={setClienteId} consumidorFinal required />
          </Campo>
        )}
        <Campo etiqueta="Nombre">
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={200} autoFocus />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Monto acordado" ayuda={`Si no lo ponés, suman las facturas. El plan de pagos se carga después, en la ${etiquetaMin}.`} className={monedaFija ? 'sm:col-span-2' : ''}>
            <EntradaNumero value={montoAcordado} onValueChange={setMontoAcordado} sinNegativos />
          </Campo>
          {!monedaFija && (
            <Campo etiqueta="Moneda">
              <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)}>
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Selector>
            </Campo>
          )}
        </div>
        <AlertaError error={crear.error} />
        <AccionesModal>
          <Boton variante="terciario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={crear.isPending}>
            Crear {etiquetaMin}
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}
