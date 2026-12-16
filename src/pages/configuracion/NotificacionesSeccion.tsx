import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { EsqueletoLista, EsqueletoSeccion } from '@/components/Esqueletos';
import { AlertaError, Aviso, Boton, BotonIcono, Campo, Entrada, EntradaNumero, Tarjeta } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { dinero, fecha } from '@/lib/formato';
import type { HistorialAvisos, ItemAviso, PreferenciasEmpresa, VistaPreviaAviso } from '@/lib/tipos';
import { toast } from '@/lib/toasts';
import { useApi } from '@/lib/useApi';

/**
 * Avisos de vencimientos por correo: todos los días desde unos días antes hasta el
 * vencimiento y, con lo vencido, cada lunes. Lo que falta certificar de una obra no vence: no entra.
 */
export function NotificacionesSeccion() {
  const { pedir } = useApi();
  const { data, error } = useQuery({ queryKey: ['preferencias'], queryFn: () => pedir<PreferenciasEmpresa>('/configuracion/preferencias') });
  const historial = useQuery({ queryKey: ['avisos', 'historial'], queryFn: () => pedir<HistorialAvisos>('/avisos/historial') });
  if (error ?? historial.error) return <AlertaError error={error ?? historial.error} />;
  if (!data || !historial.data) return <EsqueletoSeccion tarjetas={2} campos={3} />;
  return (
    <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
      <Vencimientos preferencias={data} destinatarios={historial.data.destinatarios ?? []} />
      <ParaAvisar ultimo={historial.data.envios.find((e) => e.transporte !== 'log')?.fecha} />
    </div>
  );
}

function cuandoAvisa(dias: number): string {
  const antes = dias === 0 ? 'El día del vencimiento' : `Todos los días, desde ${dias === 1 ? '1 día' : `${dias} días`} antes hasta el vencimiento`;
  return `${antes}. Si queda algo vencido, cada lunes.`;
}

function Vencimientos({ preferencias, destinatarios }: { preferencias: PreferenciasEmpresa; destinatarios: string[] }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [activos, setActivos] = useState(preferencias.avisosEmail);
  const [dias, setDias] = useState(String(preferencias.diasAvisoVencimiento));
  // Siempre al menos un renglón para escribir.
  const [correos, setCorreos] = useState(destinatarios.length ? destinatarios : ['']);
  const cambiarCorreo = (n: number, v: string) => setCorreos((cs) => cs.map((c, i) => (i === n ? v : c)));
  const guardar = useMutation({
    meta: { exito: 'Notificaciones guardadas.', error: 'No se pudieron guardar las notificaciones.' },
    mutationFn: () => pedir<PreferenciasEmpresa>('/configuracion/preferencias', 'PATCH', { avisosEmail: activos, ...(activos ? { diasAvisoVencimiento: Number(dias), emailsAvisos: correos.map((c) => c.trim()) } : {}) }),
    onSuccess: (p) => {
      queryClient.setQueryData(['preferencias'], p);
      void queryClient.invalidateQueries({ queryKey: ['avisos'] });
    },
  });
  useCambiosSinGuardar([activos, dias, correos], guardar);
  const probar = useMutation({
    meta: { error: 'No se pudo enviar el correo de prueba.' },
    mutationFn: () => pedir<{ enviado: boolean; destinatarios?: string[]; transporte?: 'smtp' | 'log' }>('/avisos/probar', 'POST'),
    onSuccess: (r) => {
      if (r.enviado && r.transporte !== 'log') toast.exito('Correo de prueba enviado.', r.destinatarios?.join(', '));
      else toast.error('No se envió el correo de prueba.');
    },
  });

  return (
    <Tarjeta titulo="Vencimientos">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={activos} onChange={(e) => setActivos(e.target.checked)} />
          <span>
            Recibir avisos por correo electrónico
            {activos && dias !== '' && <span className="block text-xs text-fk-gris-texto">{cuandoAvisa(Number(dias))}</span>}
          </span>
        </label>
        {activos && (
          <>
            <Campo etiqueta="Días de anticipación" className="max-w-xs">
              <EntradaNumero value={dias} onValueChange={setDias} maxDecimales={0} sinNegativos required />
            </Campo>
            <div role="group" aria-label="Quién los recibe" className="space-y-2">
              <h3 className="fk-etiqueta">Quién los recibe</h3>
              {correos.map((c, n) => (
                <div key={n} className="flex items-end gap-2">
                  <Campo etiqueta={correos.length > 1 ? `Correo electrónico ${n + 1}` : 'Correo electrónico'} className="min-w-0 flex-1">
                    <Entrada type="email" value={c} onChange={(e) => cambiarCorreo(n, e.target.value)} maxLength={120} required />
                  </Campo>
                  {correos.length > 1 && <BotonIcono etiqueta="Quitar" icono={Trash2} peligro onClick={() => setCorreos((cs) => cs.filter((_, i) => i !== n))} />}
                </div>
              ))}
              {correos.length < 10 && (
                <Boton variante="fantasma" onClick={() => setCorreos((cs) => [...cs, ''])}>
                  <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                  Agregar otro correo
                </Boton>
              )}
            </div>
          </>
        )}
        <AlertaError error={guardar.error ?? probar.error} />
        {probar.data?.transporte === 'log' && <Aviso>El envío de correos todavía no está activado en Faktia: la prueba no salió.</Aviso>}
        <div className="flex flex-wrap justify-end gap-2">
          <Boton variante="terciario" cargando={probar.isPending} onClick={() => probar.mutate()}>
            Mandarme una prueba
          </Boton>
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}

/** Lo que entra en los avisos: lo próximo y lo vencido. */
function ParaAvisar({ ultimo }: { ultimo?: string }) {
  const { pedir } = useApi();
  const vista = useQuery({ queryKey: ['avisos', 'vista-previa'], queryFn: () => pedir<VistaPreviaAviso>('/avisos/vista-previa') });
  const { proximos = [], vencidos = [] } = vista.data ?? {};

  return (
    <Tarjeta titulo="Para avisar">
      <div className="space-y-6">
        {vista.error ? (
          <AlertaError error={vista.error} />
        ) : !vista.data ? (
          <EsqueletoLista filas={3} />
        ) : proximos.length + vencidos.length === 0 ? (
          <p className="text-sm text-fk-gris-texto">Nada vencido ni por vencer.</p>
        ) : (
          <>
            <Grupo titulo="Por vencer" items={proximos} />
            <Grupo titulo={vista.data.avisaVencidosHoy ? 'Vencido' : 'Vencido · se avisa el lunes'} items={vencidos} />
          </>
        )}
        {ultimo && <p className="text-xs text-fk-gris-texto">Último aviso: {fecha(ultimo)}.</p>}
      </div>
    </Tarjeta>
  );
}

function Grupo({ titulo, items }: { titulo: string; items: ItemAviso[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="fk-etiqueta">{titulo}</h3>
      <ul className="divide-y divide-fk-borde text-sm">
        {items.map((i, n) => (
          <li key={n} className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="font-medium">{i.cliente}</span>
              <span className="block text-xs text-fk-gris-texto">
                {i.concepto}
                {i.proyecto ? ` · ${i.proyecto}` : ''} · {fecha(i.fechaVencimiento)}
              </span>
            </span>
            <span className="fk-num whitespace-nowrap">{dinero(i.pendiente, i.moneda)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
