import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { EditorTexto, TextoFormato } from '@/components/EditorTexto';
import { EsqueletoLista } from '@/components/Esqueletos';
import { AccionesModal, AlertaError, Boton, BotonIcono, Modal, Vacio } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { comoHtml, textoSinFormato } from '@/lib/formato';
import type { ObservacionCatalogo } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

// Catálogo de observaciones: se administra desde la Biblioteca y, sin salir, desde un presupuesto.

export function NuevaObservacion({ onClick }: { onClick: () => void }) {
  return (
    <Boton variante="terciario" onClick={onClick}>
      <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
      Nueva observación
    </Boton>
  );
}

/** Modal con el catálogo, para cambiarlo sin dejar el presupuesto que se está cargando. */
export function ObservacionesModal({ onCerrar }: { onCerrar: () => void }) {
  const [editando, setEditando] = useState<ObservacionCatalogo | 'nueva' | null>(null);
  // De a un modal por vez: al guardar o cancelar, vuelve a la lista.
  if (editando) return <ObservacionModal observacion={editando === 'nueva' ? null : editando} onCerrar={() => setEditando(null)} />;
  return (
    <Modal abierto titulo="Observaciones guardadas" onCerrar={onCerrar} ancho="grande">
      <ListaObservaciones onEditar={setEditando} />
      <AccionesModal>
        <NuevaObservacion onClick={() => setEditando('nueva')} />
        <Boton onClick={onCerrar}>Listo</Boton>
      </AccionesModal>
    </Modal>
  );
}

export function ListaObservaciones({ onEditar }: { onEditar: (o: ObservacionCatalogo) => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { data, error } = useQuery({ queryKey: ['presupuestos', 'observaciones'], queryFn: () => pedir<ObservacionCatalogo[]>('/presupuestos/biblioteca/observaciones') });
  const eliminar = useMutation({
    meta: { exito: 'Observación eliminada.', error: 'No se pudo eliminar la observación.' },
    mutationFn: (id: string) => pedir(`/presupuestos/biblioteca/observaciones/${id}`, 'DELETE'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['presupuestos', 'observaciones'] }),
  });
  if (error) return <AlertaError error={error} />;
  if (!data) return <EsqueletoLista filas={4} conImporte={false} />;
  return (
    <>
      <p className="mb-4 text-sm text-fk-gris-texto">Escribí {'{valor}'} donde va lo que se completa en cada presupuesto. Por ejemplo: Plazo de obra: {'{valor}'}.</p>
      {data.length === 0 ? (
        <Vacio>Todavía no hay observaciones.</Vacio>
      ) : (
        <ul className="divide-y divide-fk-borde">
          {data.map((o) => (
            <li key={o.id} className="flex min-h-12 items-center gap-3 py-2">
              <div className="min-w-0 flex-1 text-sm">
                <TextoFormato html={comoHtml(o.texto)} />
                <p className="text-xs text-fk-gris-texto">
                  {[o.porDefecto ? 'Tildada por defecto' : null, o.llevaValor && o.valorSugerido ? `Valor sugerido: ${textoSinFormato(o.valorSugerido)}` : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <BotonIcono etiqueta="Editar" icono={Pencil} onClick={() => onEditar(o)} />
              <BotonIcono etiqueta="Quitar" icono={Trash2} peligro onClick={async () => (await confirmar({ titulo: '¿Quitar la observación?', mensaje: 'Deja de ofrecerse en los presupuestos nuevos. Los que ya la usan no cambian.', accion: 'Quitar', peligro: true })) && eliminar.mutate(o.id)} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ObservacionModal({ observacion, onCerrar }: { observacion: ObservacionCatalogo | null; onCerrar: () => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState(observacion?.texto ?? '');
  const [valorSugerido, setValorSugerido] = useState(observacion?.valorSugerido ?? '');
  const [porDefecto, setPorDefecto] = useState(observacion?.porDefecto ?? false);
  const guardar = useMutation({
    meta: { exito: observacion ? 'Observación actualizada.' : 'Observación agregada.', error: 'No se pudo guardar la observación.' },
    mutationFn: () => {
      const body = { texto: texto.trim(), llevaValor: texto.includes('{valor}'), valorSugerido: textoSinFormato(valorSugerido).trim() ? valorSugerido.trim() : undefined, porDefecto };
      return observacion ? pedir(`/presupuestos/biblioteca/observaciones/${observacion.id}`, 'PUT', body) : pedir('/presupuestos/biblioteca/observaciones', 'POST', body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presupuestos', 'observaciones'] });
      onCerrar();
    },
  });
  useCambiosSinGuardar([texto, valorSugerido, porDefecto], guardar);
  return (
    <Modal abierto titulo={observacion ? 'Editar observación' : 'Nueva observación'} onCerrar={onCerrar} ancho="grande">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (textoSinFormato(texto).trim()) guardar.mutate();
        }}
      >
        <div className="space-y-1">
          <span className="text-[13px] font-semibold text-fk-grafito">Texto</span>
          <EditorTexto etiqueta="Texto de la observación" value={texto} onChange={setTexto} minAlto="min-h-12" placeholder="La cotización adjunta NO incluye IVA 21%." />
          <p className="text-xs text-fk-gris-texto">Podés marcar en negrita, cursiva, subrayado o color lo que quieras destacar.</p>
        </div>
        {texto.includes('{valor}') && (
          <div className="space-y-1">
            <span className="text-[13px] font-semibold text-fk-grafito">Valor sugerido</span>
            <EditorTexto etiqueta="Valor sugerido" value={valorSugerido} onChange={setValorSugerido} minAlto="min-h-10" placeholder="120 días hábiles" />
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={porDefecto} onChange={(e) => setPorDefecto(e.target.checked)} />
          Viene tildada en un presupuesto nuevo
        </label>
        <AlertaError error={guardar.error} />
        <AccionesModal>
          <Boton variante="terciario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar
          </Boton>
        </AccionesModal>
      </form>
    </Modal>
  );
}
