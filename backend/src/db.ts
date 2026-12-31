import { Collection, Db, MongoClient } from 'mongodb';
import {
  JugadorDoc,
  MovimientoSaldoDoc,
  PiezaDoc,
  RobotDoc,
} from './types';

let client: MongoClient | null = null;
let db: Db | null = null;

export interface AppCollections {
  jugadores: Collection<JugadorDoc>;
  piezas: Collection<PiezaDoc>;
  robots: Collection<RobotDoc>;
  movimientos_saldo: Collection<MovimientoSaldoDoc>;
}

/**
 * Conecta con MongoDB usando MONGODB_URI y MONGODB_DB_NAME, e inicializa índices únicos.
 */
export async function connectDB(): Promise<Db> {
  if (db) {
    return db;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Falta la variable de entorno MONGODB_URI');
  }

  const dbName = process.env.MONGODB_DB_NAME || 'jugadores_garaje_db';

  client = new MongoClient(uri);
  await client.connect();
  db = client.db(dbName);

  const jugadores = db.collection<JugadorDoc>('jugadores');
  await jugadores.createIndex({ email: 1 }, { unique: true });
  await jugadores.createIndex({ alias: 1 }, { unique: true });

  return db;
}

/**
 * Devuelve la instancia activa de Db o lanza error si no está conectada.
 */
export function getDB(): Db {
  if (!db) {
    throw new Error('La base de datos no está conectada. Llama a connectDB() primero.');
  }
  return db;
}

/**
 * Devuelve las colecciones tipadas del módulo 3.
 */
export function getCollections(): AppCollections {
  const activeDb = getDB();
  return {
    jugadores: activeDb.collection<JugadorDoc>('jugadores'),
    piezas: activeDb.collection<PiezaDoc>('piezas'),
    robots: activeDb.collection<RobotDoc>('robots'),
    movimientos_saldo: activeDb.collection<MovimientoSaldoDoc>('movimientos_saldo'),
  };
}

/**
 * Cierra la conexión activa con MongoDB.
 */
export async function closeDB(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}
