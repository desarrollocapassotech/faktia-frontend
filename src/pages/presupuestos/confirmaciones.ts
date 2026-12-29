import { confirmar } from '@/lib/confirmar';
import type { EstadoPresupuesto } from '@/lib/tipos';

// Confirmaciones de las acciones importantes de un presupuesto (las usan el detalle y la lista).

type CambioEstado = Exclude<EstadoPresupuesto, 'VENCIDO'>;

/**
 * `obra`: cómo llama la empresa a sus trabajos, si tiene el módulo (al aceptarlo, nace sola).
 * `conObra`: el presupuesto ya tiene la suya, que se borra si vuelve atrás.
 */
export function confirmarCambioEstado(numero: string, estado: CambioEstado, obra?: string, conObra = false): Promise<boolean> {
  if (obra && conObra && estado !== 'ACEPTADO')
    return confirmar({
      titulo: '¿Deshacer el aceptado?',
      mensaje: `El presupuesto ${numero} vuelve a ${estado === 'RECHAZADO' ? 'Rechazado' : 'Enviado'} y se borra su ${obra}, que todavía no tiene cobros.`,
      accion: 'Deshacer',
      peligro: true,
    });
  switch (estado) {
    case 'ENVIADO':
      return confirmar({ titulo: '¿Marcar como enviado?', mensaje: `El presupuesto ${numero} pasa a Enviado y deja de poder editarse.`, accion: 'Marcar como enviado' });
    case 'BORRADOR':
      return confirmar({ titulo: '¿Volver a borrador?', mensaje: `El presupuesto ${numero} vuelve a Borrador y se puede editar de nuevo.`, accion: 'Volver a borrador' });
    case 'ACEPTADO':
      return confirmar({
        titulo: '¿Marcar como aceptado?',
        mensaje: obra
          ? `El presupuesto ${numero} queda aceptado y deja de poder editarse. Se crea su ${obra} y la cobrás desde la cuenta del cliente.`
          : `El presupuesto ${numero} queda aceptado y deja de poder editarse.`,
        accion: 'Marcar como aceptado',
      });
    case 'RECHAZADO':
      return confirmar({ titulo: '¿Marcar como rechazado?', mensaje: `El presupuesto ${numero} queda rechazado.`, accion: 'Marcar como rechazado', peligro: true });
  }
}

export function confirmarDuplicado(numero: string, reemplaza = false): Promise<boolean> {
  return reemplaza
    ? confirmar({
        titulo: '¿Duplicar y reemplazar?',
        mensaje: `Se crea un borrador nuevo con los mismos datos y el presupuesto ${numero} queda rechazado.`,
        accion: 'Duplicar y reemplazar',
        peligro: true,
      })
    : confirmar({ titulo: '¿Duplicar el presupuesto?', mensaje: `Se crea un borrador nuevo con los datos del ${numero}, número propio y fecha de hoy.`, accion: 'Duplicar' });
}

export function confirmarEliminacion(numero: string): Promise<boolean> {
  return confirmar({ titulo: '¿Eliminar el borrador?', mensaje: `El presupuesto ${numero} se borra y no se puede recuperar.`, accion: 'Eliminar', peligro: true });
}

export function confirmarCrearObra(numero: string, obra: string): Promise<boolean> {
  return confirmar({ titulo: `¿Crear ${obra}?`, mensaje: `Se crea con el total del presupuesto ${numero} y la cobrás desde la cuenta del cliente.`, accion: `Crear ${obra}` });
}
