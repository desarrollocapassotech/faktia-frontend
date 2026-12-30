import { Plus, Trash2 } from 'lucide-react';
import { Boton, BotonIcono, Campo, Entrada, EntradaNumero } from '@/components/ui';
import { confirmar } from '@/lib/confirmar';
import { dinero } from '@/lib/formato';
import type { Moneda } from '@/lib/tipos';
import { conPorcentaje, hitosDePlantilla, nuevoHito, PLANTILLAS_PLAN, porcentajeDe, sumaHitos, type HitoEditable } from './plan';

/** Plan de pagos: el monto acordado dividido en hitos (anticipo, al terminar…), cada uno con su vencimiento si tiene. */
export function EditorPlan({
  hitos,
  onCambiar,
  montoAcordado,
  moneda,
}: {
  hitos: HitoEditable[];
  onCambiar: (hitos: HitoEditable[]) => void;
  montoAcordado: string;
  moneda: Moneda;
}) {
  const total = sumaHitos(hitos);
  const acordado = Number(montoAcordado) || 0;
  const diferencia = Math.round((acordado - total) * 100) / 100;
  const cambiar = (clave: string, campo: keyof HitoEditable, valor: string) =>
    // Un importe escrito a mano manda: el porcentaje pasa a salir de él.
    onCambiar(hitos.map((h) => (h.clave === clave ? { ...h, [campo]: valor, ...(campo === 'importe' ? { porcentaje: undefined } : {}) } : h)));
  const conCobros = hitos.some((h) => h.bloqueado);

  async function usarPlantilla(partes: Array<[string, number]>) {
    const conDatos = hitos.some((h) => h.descripcion.trim() || Number(h.importe));
    if (conDatos && !(await confirmar({ titulo: '¿Reemplazar el plan?', mensaje: 'Los pagos que cargaste se cambian por los de esta forma de pago.', accion: 'Reemplazar' }))) return;
    onCambiar(hitosDePlantilla(partes, acordado));
  }

  return (
    <div className="space-y-3">
      {!conCobros && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Formas de pago">
          <span className="text-sm text-fk-gris-texto">Armar rápido:</span>
          {PLANTILLAS_PLAN.map((p) => (
            <button
              key={p.nombre}
              type="button"
              onClick={() => void usarPlantilla(p.partes)}
              className="min-h-9 rounded-full border border-fk-borde px-3 text-sm text-fk-grafito transition-colors hover:bg-fk-niebla"
            >
              {p.nombre}
            </button>
          ))}
        </div>
      )}
      {hitos.length === 0 && <p className="text-sm text-fk-gris-texto">Sin hitos, el monto acordado queda como un único importe.</p>}
      {hitos.map((h, i) => (
        <div key={h.clave} data-fila={i + 1} className="grid gap-2 rounded-fk border border-fk-borde p-3 sm:grid-cols-[6rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
          <Campo etiqueta="Descripción" className="sm:col-span-4">
            <Entrada
              aria-label={`Descripción del hito ${i + 1}`}
              placeholder="Anticipo, según avance de obra, al terminar…"
              value={h.descripcion}
              onChange={(e) => cambiar(h.clave, 'descripcion', e.target.value)}
              required
              maxLength={200}
            />
          </Campo>
          <Campo etiqueta="%">
            <EntradaNumero
              aria-label={`Porcentaje del hito ${i + 1}`}
              value={porcentajeDe(h, acordado)}
              onValueChange={(v) => onCambiar(conPorcentaje(hitos, h.clave, v, acordado))}
              sinNegativos
              maxDecimales={2}
              disabled={h.bloqueado || !acordado}
            />
          </Campo>
          <Campo etiqueta="Importe">
            <EntradaNumero
              aria-label={`Importe del hito ${i + 1}`}
              value={h.importe}
              onValueChange={(v) => cambiar(h.clave, 'importe', v)}
              sinNegativos
              required
              mayorACero
              disabled={h.bloqueado}
            />
          </Campo>
          <Campo etiqueta="Vencimiento">
            <Entrada
              type="date"
              aria-label={`Vencimiento del hito ${i + 1}`}
              value={h.fechaVencimiento}
              onChange={(e) => cambiar(h.clave, 'fechaVencimiento', e.target.value)}
            />
          </Campo>
          <BotonIcono
            etiqueta="Quitar hito"
            className="sm:mt-6"
            icono={Trash2}
            peligro
            disabled={h.bloqueado}
            onClick={() => onCambiar(hitos.filter((x) => x.clave !== h.clave))}
          />
          {h.bloqueado && <p className="text-xs text-fk-gris-texto sm:col-span-4">Tiene cobros: solo cambian descripción y vencimiento.</p>}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Boton
          variante="terciario"
          onClick={() => onCambiar([...hitos, nuevoHito('', hitos.length === 0 ? montoAcordado : diferencia > 0 ? String(diferencia) : '')])}
        >
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
          Agregar hito
        </Boton>
        {hitos.length > 0 && (
          <p className={`text-sm tabular-nums ${diferencia === 0 ? 'text-fk-pino' : 'text-fk-error-texto'}`}>
            Hitos: {dinero(total, moneda)}
            {diferencia !== 0 && ` · faltan ${dinero(diferencia, moneda)} para el acordado`}
          </p>
        )}
      </div>
    </div>
  );
}
