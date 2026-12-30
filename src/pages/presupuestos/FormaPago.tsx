import { Plus, Trash2 } from 'lucide-react';
import { Boton, BotonIcono, Campo, Entrada, EntradaNumero } from '@/components/ui';
import { confirmar } from '@/lib/confirmar';
import { PLANTILLAS_PLAN } from '@/pages/proyectos/plan';
import { nuevaParte, sumaPartes, type ParteForm } from './partesPago';

/** Importe de cada parte sobre el total; la última se lleva la diferencia del redondeo (igual que el PDF y la obra). */
function importes(partes: ParteForm[], total: number): number[] {
  let resto = total;
  return partes.map((p, i) => {
    const importe = i === partes.length - 1 && sumaPartes(partes) === 100 ? resto : Math.round(total * (Number(p.porcentaje) || 0)) / 100;
    resto = Math.round((resto - importe) * 100) / 100;
    return importe;
  });
}

/**
 * Forma de pago del presupuesto en porcentajes del total: sale en el PDF y, al aceptarlo, la obra nace
 * con esos pagos.
 */
export function FormaPago({
  partes,
  onCambiar,
  total,
  editable,
  formato,
}: {
  partes: ParteForm[];
  onCambiar: (partes: ParteForm[]) => void;
  total: number;
  editable: boolean;
  formato: (n: number) => string;
}) {
  const suma = sumaPartes(partes);
  const montos = importes(partes, total);
  const cambiar = (clave: string, cambio: Partial<ParteForm>) => onCambiar(partes.map((p) => (p.clave === clave ? { ...p, ...cambio } : p)));

  async function usarPlantilla(plantilla: Array<[string, number]>) {
    const conDatos = partes.some((p) => p.descripcion.trim() || Number(p.porcentaje));
    if (conDatos && !(await confirmar({ titulo: '¿Reemplazar la forma de pago?', mensaje: 'Los pagos que cargaste se cambian por los de esta forma de pago.', accion: 'Reemplazar' }))) return;
    onCambiar(plantilla.map(([d, pct]) => nuevaParte(d, String(pct))));
  }

  if (!editable) {
    if (!partes.length) return <p className="text-sm text-fk-gris-texto">Sin forma de pago.</p>;
    return (
      <ul className="space-y-1 text-sm">
        {partes.map((p, i) => (
          <li key={p.clave} className="flex justify-between gap-3">
            <span className="min-w-0">
              {p.descripcion} · {String(Number(p.porcentaje)).replace('.', ',')}%
            </span>
            {total > 0 && <span className="fk-num">{formato(montos[i])}</span>}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-3">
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
      {partes.map((p, i) => (
        <div key={p.clave} data-fila={i + 1} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_9rem_auto]">
          <Campo etiqueta="Pago">
            <Entrada aria-label={`Pago ${i + 1}`} placeholder="Anticipo, al terminar…" value={p.descripcion} onChange={(e) => cambiar(p.clave, { descripcion: e.target.value })} maxLength={200} required />
          </Campo>
          <Campo etiqueta="%">
            <EntradaNumero aria-label={`Porcentaje del pago ${i + 1}`} value={p.porcentaje} onValueChange={(v) => cambiar(p.clave, { porcentaje: v })} maxDecimales={2} sinNegativos mayorACero required />
          </Campo>
          <p className="fk-num hidden h-10 items-center justify-end text-sm text-fk-gris-texto sm:flex">{total > 0 ? formato(montos[i]) : ''}</p>
          <BotonIcono etiqueta={`Quitar el pago ${i + 1}`} icono={Trash2} peligro onClick={() => onCambiar(partes.filter((x) => x.clave !== p.clave))} />
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Boton variante="terciario" type="button" onClick={() => onCambiar([...partes, nuevaParte('', suma < 100 ? String(Math.round((100 - suma) * 100) / 100) : '')])}>
          <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          Agregar pago
        </Boton>
        {partes.length > 0 && suma !== 100 && <p className="text-sm text-fk-error-texto">Suma {String(suma).replace('.', ',')}%: tiene que sumar 100%.</p>}
      </div>
    </div>
  );
}
