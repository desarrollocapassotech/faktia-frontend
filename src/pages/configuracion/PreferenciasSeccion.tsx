import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { EsqueletoSeccion } from '@/components/Esqueletos';
import { AlertaError, Boton, Campo, Entrada, EntradaNumero, Tarjeta } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import type { PreferenciasEmpresa } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

/** Cómo se llaman los proyectos en la empresa y cuánto valen los presupuestos. */
export function PreferenciasSeccion() {
  const { pedir } = useApi();
  const { data, error } = useQuery({ queryKey: ['preferencias'], queryFn: () => pedir<PreferenciasEmpresa>('/configuracion/preferencias') });
  if (error) return <AlertaError error={error} />;
  if (!data) return <EsqueletoSeccion tarjetas={1} campos={3} />;
  return <Formulario preferencias={data} />;
}

function Formulario({ preferencias }: { preferencias: PreferenciasEmpresa }) {
  const { pedir } = useApi();
  const { refrescarPerfil } = useAuth();
  const queryClient = useQueryClient();
  const conPresupuestos = preferencias.modulos.includes('presupuestos');
  const [f, setF] = useState({
    singular: preferencias.etiquetaProyecto,
    plural: preferencias.etiquetaProyectoPlural,
    validez: String(preferencias.diasValidezPresupuesto),
  });
  const guardar = useMutation({
    meta: { exito: 'Preferencias guardadas.', error: 'No se pudieron guardar las preferencias.' },
    mutationFn: () =>
      pedir<PreferenciasEmpresa>('/configuracion/preferencias', 'PATCH', {
        etiquetaProyecto: f.singular.trim(),
        etiquetaProyectoPlural: f.plural.trim(),
        ...(conPresupuestos ? { diasValidezPresupuesto: Number(f.validez) } : {}),
      }),
    onSuccess: async (p) => {
      queryClient.setQueryData(['preferencias'], p);
      // El menú toma la etiqueta del perfil de la sesión.
      await refrescarPerfil();
    },
  });
  useCambiosSinGuardar(f, guardar);

  return (
    <Tarjeta>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <div className={`grid gap-4 sm:grid-cols-2 ${conPresupuestos ? 'xl:grid-cols-3' : ''}`}>
          <Campo etiqueta="Cómo le decís a cada trabajo" ayuda="Por ejemplo: Obra.">
            <Entrada value={f.singular} onChange={(e) => setF({ ...f, singular: e.target.value })} maxLength={40} required />
          </Campo>
          <Campo etiqueta="En plural" ayuda="Por ejemplo: Obras.">
            <Entrada value={f.plural} onChange={(e) => setF({ ...f, plural: e.target.value })} maxLength={40} required />
          </Campo>
          {conPresupuestos && (
            <Campo etiqueta="Validez de los presupuestos (días)" ayuda="Después pasan solos a vencidos.">
              <EntradaNumero value={f.validez} onValueChange={(validez) => setF({ ...f, validez })} maxDecimales={0} sinNegativos mayorACero required />
            </Campo>
          )}
        </div>
        <AlertaError error={guardar.error} />
        <div className="flex justify-end">
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
