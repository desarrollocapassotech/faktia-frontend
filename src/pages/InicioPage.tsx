import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, CircleCheck, FilePlus, HandCoins, Package, Receipt, ScrollText } from 'lucide-react';
import { EsqueletoTarjeta } from '@/components/Esqueletos';
import { EncabezadoPagina } from '@/components/ui';
import { useEmpresa } from '@/lib/modulos';
import { Asistente } from './inicio/Asistente';
import { useEstadoAsistente, type Atajo } from '@/lib/asistente';
import { FinalizarModal, RegistrarPagoModal } from './inicio/modalesInicio';

/** En pantallas anchas, todos los botones en una fila. */
const COLUMNAS: Record<number, string> = { 1: '', 2: '', 4: 'xl:grid-cols-4', 5: 'xl:grid-cols-5' };

/**
 * Inicio: el asistente, con lo de todos los días a un clic dentro del chat. Sin asistente en el
 * servidor, lo de todos los días va en botones grandes. Pensado para quien no usa sistemas.
 */
export function InicioPage() {
  const navigate = useNavigate();
  const { tiene, etiquetaMin } = useEmpresa();
  const asistente = useEstadoAsistente();
  const [modal, setModal] = useState<'finalizar' | 'pago' | null>(null);
  const cerrar = () => setModal(null);

  const atajos: Atajo[] = [
    ...(tiene('caja') ? [{ id: 'caja', titulo: 'Caja del día', icono: Banknote, ir: () => navigate('/caja') }] : []),
    ...(tiene('presupuestos') ? [{ id: 'presupuesto', titulo: 'Nuevo presupuesto', icono: FilePlus, ir: () => navigate('/presupuestos/nuevo') }] : []),
    ...(tiene('proyectos') ? [{ id: 'finalizar', titulo: `Finalizar ${etiquetaMin}`, icono: CircleCheck, ir: () => setModal('finalizar') }] : []),
    ...(tiene('proyectos') || (tiene('cuenta-corriente') && tiene('materiales')) ? [{ id: 'pago', titulo: 'Registrar pago', icono: HandCoins, ir: () => setModal('pago') }] : []),
    ...(tiene('comprobantes') ? [{ id: 'factura', titulo: 'Nueva factura', icono: Receipt, ir: () => navigate('/comprobantes/nuevo?tipo=factura') }] : []),
    ...(tiene('recibos') && !tiene('proyectos')
      ? [{ id: 'recibo', titulo: 'Nuevo recibo', icono: ScrollText, ir: () => navigate('/comprobantes/nuevo?tipo=recibo') }]
      : []),
    ...(tiene('materiales') ? [{ id: 'materiales', titulo: 'Materiales', icono: Package, ir: () => navigate('/materiales') }] : []),
  ];

  return (
    <div className="space-y-6">
      <EncabezadoPagina titulo={asistente.data?.disponible ? 'Asistente' : 'Inicio'} tituloEnBarra />

      {asistente.isPending ? (
        <EsqueletoTarjeta lineas={4} />
      ) : asistente.data?.disponible ? (
        <Asistente atajos={atajos} />
      ) : (
        <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${COLUMNAS[atajos.length] ?? 'xl:grid-cols-3'}`}>
          {atajos.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={a.ir}
              className="group flex min-h-32 max-xl:last:odd:col-span-2 flex-col items-center justify-center gap-3 rounded-fk border border-fk-borde bg-fk-blanco px-3 py-5 sm:min-h-36 sm:gap-4 sm:px-4 sm:py-6 text-center transition-all hover:-translate-y-0.5 hover:border-fk-fiordo motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span className="flex h-14 w-14 items-center sm:h-16 sm:w-16 justify-center rounded-full bg-fk-niebla text-fk-fiordo transition-colors group-hover:bg-fk-fiordo group-hover:text-fk-blanco">
                <a.icono className="h-8 w-8" strokeWidth={1.5} aria-hidden />
              </span>
              <span className="text-base leading-tight font-semibold text-fk-fiordo sm:text-lg">{a.titulo}</span>
            </button>
          ))}
        </div>
      )}

      {modal === 'finalizar' && <FinalizarModal onCerrar={cerrar} />}
      {modal === 'pago' && <RegistrarPagoModal onCerrar={cerrar} />}
    </div>
  );
}
