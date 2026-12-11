import { DESCRIPCIONES_MODULO, MODULOS, NOMBRES_MODULO, type Modulo } from '@/lib/modulos';

/** Módulos contratados: una casilla por módulo con su nombre y qué habilita. */
export function SelectorModulos({ value, onChange }: { value: Modulo[]; onChange: (m: Modulo[]) => void }) {
  const cambiar = (m: Modulo, marcado: boolean) => onChange(MODULOS.filter((x) => (x === m ? marcado : value.includes(x))));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 text-sm">
        <button type="button" className="font-semibold text-fk-fiordo underline-offset-2 hover:underline" onClick={() => onChange([...MODULOS])}>
          Todos
        </button>
        <span aria-hidden className="text-fk-borde">
          |
        </span>
        <button type="button" className="font-semibold text-fk-fiordo underline-offset-2 hover:underline" onClick={() => onChange([])}>
          Ninguno
        </button>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {MODULOS.map((m) => (
          <li key={m}>
            <label className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-fk border p-3 transition-colors ${value.includes(m) ? 'border-fk-fiordo bg-fk-niebla/40' : 'border-fk-borde hover:bg-fk-niebla/30'}`}>
              <input type="checkbox" className="mt-1" checked={value.includes(m)} onChange={(e) => cambiar(m, e.target.checked)} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{NOMBRES_MODULO[m]}</span>
                <span className="block text-xs text-fk-gris-texto">{DESCRIPCIONES_MODULO[m]}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
