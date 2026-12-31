import 'dotenv/config';
import { closeDB, connectDB } from './db';
import { registerRoute, sendJson, startServer } from './http';

const PORT = Number(process.env.PORT) || 3000;

registerRoute('GET', '/health', ({ res }) => {
  sendJson(res, 200, {
    ok: true,
    servicio: 'warbots-modulo-3',
    db: 'conectada',
  });
});

// Placeholder para registro de rutas APIs 21–30:
// - Módulo Jugadores (APIs 21–24)
// - Módulo Inventario (APIs 25–27)
// - Módulo Robots (APIs 28–30)

async function bootstrap(): Promise<void> {
  await connectDB();
  const server = await startServer(PORT);
  console.log(`Servidor WAR-BOTS Módulo 3 escuchando en puerto ${PORT}`);

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Recibida señal ${signal}, cerrando servidor y base de datos...`);
    server.close(async () => {
      await closeDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrap().catch((err) => {
  console.error('Error fatal al iniciar el servidor:', err);
  process.exit(1);
});
