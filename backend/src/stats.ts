import { EstadoRobot, HP_MIN_OPERATIVO, PiezaDoc, RobotStats } from './types';

/**
 * Determina si un valor de HP o conjunto de piezas cumple el umbral operativo (>= 25).
 */
export function esRobotOperativo(piezasOHp: PiezaDoc[] | number): boolean {
  if (typeof piezasOHp === 'number') {
    return piezasOHp >= HP_MIN_OPERATIVO;
  }
  if (piezasOHp.length === 0) {
    return false;
  }
  // shortcut: se evalúa cada pieza equipada contra HP_MIN_OPERATIVO; revisar si la regla final usa promedio o HP mínimo de chasis.
  return piezasOHp.every((pieza) => pieza.hp >= HP_MIN_OPERATIVO);
}

/**
 * Determina el estado estructural del robot según sus piezas equipadas.
 */
export function estadoRobot(piezas: PiezaDoc[]): EstadoRobot {
  return piezas.length > 0 ? 'ENSAMBLADO' : 'CHASIS_NUDO';
}

/**
 * Calcula las estadísticas agregadas de un robot a partir de sus piezas equipadas.
 */
export function calcularStatsRobot(piezas: PiezaDoc[]): RobotStats {
  let ataque = 0;
  let defensa = 0;
  let velocidad = 0;
  let energia = 0;
  let hpTotal = 0;
  let hpMaxTotal = 0;

  for (const pieza of piezas) {
    ataque += pieza.ataque;
    defensa += pieza.defensa;
    velocidad += pieza.velocidad;
    energia += pieza.energia;
    hpTotal += pieza.hp;
    hpMaxTotal += pieza.hpMax;
  }

  return {
    ataque,
    defensa,
    velocidad,
    energia,
    hpTotal,
    hpMaxTotal,
    cantidadPiezas: piezas.length,
    operativo: esRobotOperativo(piezas),
    estado: estadoRobot(piezas),
  };
}
