import { useEmpresa } from '@/lib/modulos';

/** Los proveedores se usan con materiales o con la caja (pagos a proveedor). El empleado de mostrador siempre los ve. */
export function useConProveedores() {
  const { tiene, esEmpleado } = useEmpresa();
  return esEmpleado || tiene('materiales') || tiene('caja');
}

/** Título de la sección del menú que junta clientes y proveedores. */
export function useTituloContactos() {
  return useConProveedores() ? 'Contactos' : 'Clientes';
}
