import { ObjectId } from 'mongodb';

// shortcut: definiciones preliminares de categorías, movimientos y DTOs para APIs 21–30 mientras no se integre el esquema externo definitivo; revisar al implementar módulos.

export const CATEGORIAS_PIEZA = ['CHASIS', 'MOTOR', 'ARMA', 'ESCUDO'] as const;
export type CategoriaPieza = (typeof CATEGORIAS_PIEZA)[number];

export const ORIGENES_PIEZA = ['FABRICA', 'CHATARRERIA'] as const;
export type OrigenPieza = (typeof ORIGENES_PIEZA)[number];

export const TIPOS_MOVIMIENTO_SALDO = [
  'SALDO_INICIAL',
  'RESCATE',
  'COMPRA_PIEZA',
  'VENTA_PIEZA',
  'REPARACION',
  'OTRO',
] as const;
export type TipoMovimientoSaldo = (typeof TIPOS_MOVIMIENTO_SALDO)[number];

export const ESTADOS_ROBOT = ['CHASIS_NUDO', 'ENSAMBLADO'] as const;
export type EstadoRobot = (typeof ESTADOS_ROBOT)[number];

export const SALDO_INICIAL = 1000;
export const NIVEL_INICIAL = 1;
export const RESCATE_MONTO = 500;
export const HP_FABRICA = 100;
export const HP_CHATARRERIA = 50;
export const HP_MAX_DEFAULT = 100;
export const HP_MIN_OPERATIVO = 25;
export const MAX_ARMAS_POR_ROBOT = 2;

export interface JugadorDoc {
  _id?: ObjectId;
  nombre: string;
  alias: string;
  email: string;
  saldo: number;
  nivel: number;
  fechaCreacion: Date;
  fechaActualizacion: Date;
}

export interface PiezaDoc {
  _id?: ObjectId;
  jugadorId: ObjectId;
  nombre: string;
  categoria: CategoriaPieza;
  origen: OrigenPieza;
  hp: number;
  hpMax: number;
  ataque: number;
  defensa: number;
  velocidad: number;
  energia: number;
  equipadaEnRobotId?: ObjectId | null;
  fechaCreacion: Date;
}

export interface RobotDoc {
  _id?: ObjectId;
  jugadorId: ObjectId;
  nombre: string;
  estado: EstadoRobot;
  piezasIds: ObjectId[];
  fechaCreacion: Date;
  fechaActualizacion: Date;
}

export interface MovimientoSaldoDoc {
  _id?: ObjectId;
  jugadorId: ObjectId;
  tipo: TipoMovimientoSaldo;
  monto: number;
  saldoAnterior: number;
  saldoNuevo: number;
  descripcion: string;
  referenciaId?: ObjectId;
  fechaCreacion: Date;
}

export interface CrearJugadorDTO {
  nombre: string;
  alias: string;
  email: string;
}

export interface CrearRobotDTO {
  jugadorId: string;
  nombre: string;
  piezasIds?: string[];
}

export interface EquiparPiezaDTO {
  piezaId: string;
}

export interface RobotStats {
  ataque: number;
  defensa: number;
  velocidad: number;
  energia: number;
  hpTotal: number;
  hpMaxTotal: number;
  cantidadPiezas: number;
  operativo: boolean;
  estado: EstadoRobot;
}

export interface ErrorResponse {
  error: string;
  codigo?: string;
  detalles?: unknown;
}
