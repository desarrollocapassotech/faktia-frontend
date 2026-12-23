import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { EsqueletoSeccion } from '@/components/Esqueletos';
import { AlertaError, Boton, Campo, Entrada, Tarjeta } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { useApi } from '@/lib/useApi';

interface ConfiguracionCaja {
  horaTurnoTarde: string;
}

/** Desde qué hora lo que se carga en la caja cuenta como turno tarde. */
export function CajaSeccion() {
  const { pedir } = useApi();
  const { data, error } = useQuery({ queryKey: ['caja', 'configuracion'], queryFn: () => pedir<ConfiguracionCaja>('/caja/configuracion') });
  if (error) return <AlertaError error={error} />;
  if (!data) return <EsqueletoSeccion tarjetas={1} campos={1} />;
  return <Formulario configuracion={data} />;
}

function Formulario({ configuracion }: { configuracion: ConfiguracionCaja }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [f, setF] = useState({ horaTurnoTarde: configuracion.horaTurnoTarde });
  const guardar = useMutation({
    meta: { exito: 'Horario de los turnos guardado.', error: 'No se pudo guardar el horario de los turnos.' },
    mutationFn: () => pedir<ConfiguracionCaja>('/caja/configuracion', 'PUT', { horaTurnoTarde: f.horaTurnoTarde }),
    onSuccess: async (c) => {
      queryClient.setQueryData(['caja', 'configuracion'], c);
      // El turno de ahora depende de este horario.
      await queryClient.invalidateQueries({ queryKey: ['caja', 'dia'] });
    },
  });
  useCambiosSinGuardar(f, guardar);

  return (
    <Tarjeta titulo="Turnos de la caja">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Campo etiqueta="Desde qué hora es turno tarde" ayuda="Lo que se carga antes es de la mañana.">
            <Entrada type="time" value={f.horaTurnoTarde} onChange={(e) => setF({ horaTurnoTarde: e.target.value })} required />
          </Campo>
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
