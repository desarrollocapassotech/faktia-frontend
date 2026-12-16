import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { EditorTexto, TextoFormato } from '@/components/EditorTexto';
import { EsqueletoLista } from '@/components/Esqueletos';
import { AccionesModal, AlertaError, Boton, BotonIcono, Entrada, Modal, Vacio } from '@/components/ui';
import { useCambiosSinGuardar } from '@/lib/cambios';
import { confirmar } from '@/lib/confirmar';
import { comoHtml, normalizarBusqueda, textoEnLinea, textoSinFormato } from '@/lib/formato';
import type { ObservacionCatalogo } from '@/lib/tipos';
import { useApi } from '@/lib/useApi';

// Catálogo de observaciones: se administra desde la Biblioteca y, sin salir, desde un presupuesto.

/** Con más observaciones que estas aparece el buscador. */
const MAX_SIN_BUSCADOR = 3;

/** Sin observaciones no se muestra: el botón está en el medio de la lista vacía. */
export function NuevaObservacion({ onClick }: { onClick: () => void }) {
  const { data } = useObservacionesGuardadas();
  if (data?.length === 0) return null;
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
  const [busqueda, setBusqueda] = useState('');
  // De a un modal por vez: al guardar o cancelar, vuelve a la lista.
  if (editando) return <ObservacionModal observacion={editando === 'nueva' ? null : editando} onCerrar={() => setEditando(null)} />;
  return (
    <Modal abierto titulo="Observaciones guardadas" onCerrar={onCerrar} ancho="grande">
      <div className="space-y-4">
        <BuscadorObservaciones value={busqueda} onChange={setBusqueda} />
        <ListaObservaciones onEditar={setEditando} onNueva={() => setEditando('nueva')} busqueda={busqueda} />
      </div>
      <AccionesModal>
        <NuevaObservacion onClick={() => setEditando('nueva')} />
        <Boton onClick={onCerrar}>Listo</Boton>
      </AccionesModal>
    </Modal>
  );
}

function useObservacionesGuardadas() {
  const { pedir } = useApi();
  return useQuery({ queryKey: ['presupuestos', 'observaciones'], queryFn: () => pedir<ObservacionCatalogo[]>('/presupuestos/biblioteca/observaciones') });
}

/** Aparece recién cuando hay varias. */
export function BuscadorObservaciones({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useObservacionesGuardadas();
  if (!value && (data?.length ?? 0) <= MAX_SIN_BUSCADOR) return null;
  return <Entrada type="search" placeholder="Buscar" aria-label="Buscar una observación guardada" value={value} onChange={(e) => onChange(e.target.value)} className="sm:max-w-sm" />;
}

export function ListaObservaciones({ onEditar, onNueva, busqueda }: { onEditar: (o: ObservacionCatalogo) => void; onNueva: () => void; busqueda: string }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const { data, error } = useObservacionesGuardadas();
  const eliminar = useMutation({
    meta: { exito: 'Observación eliminada.', error: 'No se pudo eliminar la observación.' },
    mutationFn: (id: string) => pedir(`/presupuestos/biblioteca/observaciones/${id}`, 'DELETE'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['presupuestos', 'observaciones'] });
      void queryClient.invalidateQueries({ queryKey: ['presupuestos', 'biblioteca', 'inicial'] });
    },
  });
  if (error) return <AlertaError error={error} />;
  if (!data) return <EsqueletoLista filas={4} conImporte={false} />;
  if (data.length === 0) return <Vacio accion={<Boton onClick={onNueva}>Nueva observación</Boton>}>Todavía no hay observaciones.</Vacio>;
  const q = normalizarBusqueda(busqueda.trim());
  const visibles = q ? data.filter((o) => normalizarBusqueda(textoEnLinea(comoHtml(o.texto))).includes(q)) : data;
  if (visibles.length === 0) return <Vacio>No hay observaciones con ese texto.</Vacio>;
  return (
    <ul className="divide-y divide-fk-borde">
      {visibles.map((o) => (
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
  );
}

/** "valor" escrito sin las llaves, con una sola o en mayúsculas, fuera de las etiquetas HTML ("valores" no cuenta). */
const VALOR_SIN_LLAVES = /(\{\s*)?\bvalor\b(\s*\})?(?![^<>]*>)/i;
const faltanLlaves = (html: string) => !html.includes('{valor}') && VALOR_SIN_LLAVES.test(html);

export function ObservacionModal({ observacion, onCerrar }: { observacion: ObservacionCatalogo | null; onCerrar: () => void }) {
  const { pedir } = useApi();
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState(observacion?.texto ?? '');
  const [valorSugerido, setValorSugerido] = useState(observacion?.valorSugerido ?? '');
  const [porDefecto, setPorDefecto] = useState(observacion?.porDefecto ?? false);
  const campoTexto = useRef<HTMLDivElement>(null);
  function ponerLlaves() {
    setTexto((t) => t.replace(VALOR_SIN_LLAVES, '{valor}'));
    // El editor se vuelve a escribir en el próximo render: después, el cursor va al final para seguir.
    requestAnimationFrame(() => {
      const editor = campoTexto.current?.querySelector<HTMLElement>('[role=textbox]');
      if (!editor) return;
      editor.focus();
      window.getSelection()?.selectAllChildren(editor);
      window.getSelection()?.collapseToEnd();
    });
  }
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
          guardar.mutate();
        }}
      >
        <div ref={campoTexto} className="space-y-1">
          <span className="fk-rotulo-obligatorio text-[13px] font-semibold text-fk-grafito">Texto</span>
          <EditorTexto required etiqueta="Texto de la observación" value={texto} onChange={setTexto} minAlto="min-h-12" placeholder="La cotización adjunta NO incluye IVA 21%." />
          <div role="status">
            {faltanLlaves(texto) ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-fk border border-fk-borde bg-fk-blanco-roto px-3 py-2 text-sm">
                <p className="min-w-0 flex-1 basis-60">
                  ¿Ese dato cambia en cada presupuesto? Poné <b>{'{valor}'}</b>, con llaves, y lo completás al armarlo. Por ejemplo, &quot;Plazo de obra: {'{valor}'}&quot; sale como &quot;Plazo de obra: 30 días&quot;.
                </p>
                <Boton variante="terciario" onClick={ponerLlaves}>
                  Usar {'{valor}'}
                </Boton>
              </div>
            ) : (
              <p className="text-xs text-fk-gris-texto">Escribí {'{valor}'} donde va lo que se completa en cada presupuesto. Por ejemplo: Plazo de obra: {'{valor}'}.</p>
            )}
          </div>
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
