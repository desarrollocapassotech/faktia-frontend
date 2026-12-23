import { ArrowDownLeft, ArrowUpRight, Banknote, Bike, CirclePlus, Ellipsis, FileText, Landmark, Receipt, Store, Truck, type LucideIcon } from 'lucide-react';
import type { Estado } from '@/lib/formato';

export type Turno = 'MANANA' | 'TARDE';
export type TipoMovimiento = 'INGRESO' | 'EGRESO';
export type Categoria = 'MOSTRADOR' | 'REPARTO' | 'OTRO' | 'GASTO' | 'PAGO_PROVEEDOR';
export type Medio = 'EFECTIVO' | 'TRANSFERENCIA' | 'CHEQUE' | 'OTRO';
export type TipoCheque = 'PROPIO' | 'TERCERO';
export type EstadoCheque = 'EN_CARTERA' | 'ENTREGADO' | 'DEPOSITADO' | 'RECHAZADO' | 'ANULADO';

export interface ChequeCorto {
  id: string;
  tipo: TipoCheque;
  estado: EstadoCheque;
  banco: string;
  numero: string;
  fechaPago: string;
}

export interface MovimientoCaja {
  id: string;
  tipo: TipoMovimiento;
  fecha: string;
  turno: Turno;
  categoria: Categoria;
  medio: Medio;
  importe: string;
  concepto: string | null;
  proveedor: { id: string; nombre: string } | null;
  /** En repartos: a quién se le entregó. */
  cliente: { id: string; nombre: string } | null;
  cheque: ChequeCorto | null;
  observaciones: string | null;
  creadoPor: { id: string; nombre: string | null } | null;
  puedeEditar: boolean;
  createdAt: string;
}

type PorCategoriaIngreso = Record<'MOSTRADOR' | 'REPARTO' | 'OTRO', string>;
type PorCategoriaEgreso = Record<'GASTO' | 'PAGO_PROVEEDOR', string>;

export interface TotalesTurno {
  ingresos: string;
  egresos: string;
  saldo: string;
  ingresosPorCategoria: PorCategoriaIngreso;
  egresosPorCategoria: PorCategoriaEgreso;
  porMedio: Record<Medio, string>;
}

export interface DiaCaja {
  fecha: string;
  hoy: string;
  /** Turno que corresponde a esta hora en Argentina (lo decide el servidor). */
  turnoActual: Turno;
  /** true para el empleado: ve solo lo que cargó él hoy. */
  soloLoMio: boolean;
  /** null para el empleado: ve solo la lista de lo que cargó. */
  turnos: Record<Turno, TotalesTurno> | null;
  total: { ingresos: string; egresos: string; saldo: string; porMedio: Record<Medio, string> } | null;
  movimientos: MovimientoCaja[];
}

export interface ChequeResumen {
  id: string;
  banco: string;
  numero: string;
  librador: string | null;
  proveedor: string | null;
  fechaPago: string;
  importe: string;
  vencido: boolean;
}

export interface ResumenCaja {
  desde: string;
  hasta: string;
  ingresos: string;
  egresos: string;
  saldo: string;
  ingresosPorCategoria: PorCategoriaIngreso;
  /** Cómo entró lo que entró (solo ingresos). */
  ingresosPorMedio: Record<Medio, string>;
  egresosPorCategoria: PorCategoriaEgreso;
  porTurno: Record<Turno, { ingresos: string; egresos: string; saldo: string }>;
  porMedio: Record<Medio, string>;
  porDia: Array<{ fecha: string; ingresos: string; egresos: string; saldo: string; porTurno: Record<Turno, { ingresos: string; egresos: string }> }>;
  pagosPorProveedor: Array<{ proveedorId: string; nombre: string; total: string; cantidad: number }>;
  repartosPorCliente: Array<{ clienteId: string; nombre: string; total: string; cantidad: number }>;
  cheques: {
    diasProximos: number;
    enCartera: { cantidad: number; total: string };
    aCobrar: ChequeResumen[];
    propiosADebitar: { cantidad: number; total: string; cheques: ChequeResumen[] };
  };
}

export interface Cheque {
  id: string;
  tipo: TipoCheque;
  estado: EstadoCheque;
  banco: string;
  numero: string;
  librador: string | null;
  cuitLibrador: string | null;
  fechaEmision: string | null;
  fechaPago: string;
  importe: string;
  proveedor: { id: string; nombre: string } | null;
  observaciones: string | null;
  movimientos: Array<{ id: string; tipo: TipoMovimiento; fecha: string; categoria: Categoria }>;
  vencido: boolean;
}

export const TURNOS: Array<{ id: Turno; texto: string }> = [
  { id: 'MANANA', texto: 'Mañana' },
  { id: 'TARDE', texto: 'Tarde' },
];
export const TEXTO_TURNO: Record<Turno, string> = { MANANA: 'Mañana', TARDE: 'Tarde' };

/** Cada categoría con su nombre en pantalla y su ícono. */
export const CATEGORIAS: Record<Categoria, { texto: string; plural: string; icono: LucideIcon }> = {
  MOSTRADOR: { texto: 'Mostrador', plural: 'Mostrador', icono: Store },
  REPARTO: { texto: 'Reparto', plural: 'Repartos', icono: Bike },
  OTRO: { texto: 'Otro', plural: 'Otros ingresos', icono: CirclePlus },
  GASTO: { texto: 'Gasto', plural: 'Gastos', icono: Receipt },
  PAGO_PROVEEDOR: { texto: 'Pago a proveedor', plural: 'Pagos a proveedores', icono: Truck },
};
export const CATEGORIAS_INGRESO: Categoria[] = ['MOSTRADOR', 'REPARTO', 'OTRO'];
export const CATEGORIAS_EGRESO: Categoria[] = ['GASTO', 'PAGO_PROVEEDOR'];

export const MEDIOS: Record<Medio, string> = { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia', CHEQUE: 'Cheque', OTRO: 'Otro' };
export const MEDIOS_PLURAL: Record<Medio, string> = { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencias', CHEQUE: 'Cheques', OTRO: 'Otros' };
export const ICONO_MEDIO: Record<Medio, LucideIcon> = { EFECTIVO: Banknote, TRANSFERENCIA: Landmark, CHEQUE: FileText, OTRO: Ellipsis };

export const ICONO_TIPO: Record<TipoMovimiento, LucideIcon> = { INGRESO: ArrowDownLeft, EGRESO: ArrowUpRight };

export const ESTADOS_CHEQUE: Record<EstadoCheque, Estado> = {
  EN_CARTERA: { texto: 'En cartera', tono: 'pendiente' },
  ENTREGADO: { texto: 'Entregado', tono: 'info' },
  DEPOSITADO: { texto: 'Depositado', tono: 'ok' },
  RECHAZADO: { texto: 'Rechazado', tono: 'error' },
  ANULADO: { texto: 'Anulado', tono: 'info', tachado: true },
};
export const ESTADOS_POR_TIPO: Record<TipoCheque, EstadoCheque[]> = {
  PROPIO: ['ENTREGADO', 'RECHAZADO', 'ANULADO'],
  TERCERO: ['EN_CARTERA', 'ENTREGADO', 'DEPOSITADO', 'RECHAZADO'],
};
export const TIPOS_CHEQUE: Record<TipoCheque, string> = { PROPIO: 'Propio', TERCERO: 'De terceros' };

/** Turno que corresponde a esta hora (antes de las 14, mañana). */
export const turnoActual = (): Turno => (new Date().getHours() < 14 ? 'MANANA' : 'TARDE');
