import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { URL } from 'node:url';
import { ObjectId } from 'mongodb';

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const FRONTEND_DIR = path.resolve(process.cwd(), 'frontend');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly codigo?: string;
  public readonly detalles?: unknown;

  constructor(
    statusCode: number,
    message: string,
    codigo?: string,
    detalles?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

export interface HttpRequestContext {
  req: http.IncomingMessage;
  res: http.ServerResponse;
  method: string;
  path: string;
  query: URLSearchParams;
  params: Record<string, string>;
  body: unknown;
}

export type RouteHandler = (ctx: HttpRequestContext) => Promise<void> | void;

interface RegisteredRoute {
  method: string;
  pattern: string;
  regex: RegExp;
  paramNames: string[];
  handler: RouteHandler;
}

const routes: RegisteredRoute[] = [];

/**
 * Envía una respuesta JSON con encabezados estándar.
 */
export function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  data: unknown
): void {
  const payload = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

/**
 * Valida y convierte una cadena a ObjectId de MongoDB.
 */
export function validarObjectId(id: string, nombreCampo = 'id'): ObjectId {
  if (!ObjectId.isValid(id) || new ObjectId(id).toHexString() !== id) {
    throw new AppError(400, `El parámetro ${nombreCampo} no es un ObjectId válido`, 'INVALID_OBJECT_ID');
  }
  return new ObjectId(id);
}

function compilePattern(pattern: string): { regex: RegExp; paramNames: string[] } {
  const paramNames: string[] = [];
  const escaped = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        paramNames.push(segment.slice(1));
        return '([^/]+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');

  return {
    regex: new RegExp(`^${escaped}$`),
    paramNames,
  };
}

/**
 * Registra una ruta HTTP soportando segmentos dinámicos `:param`.
 */
export function registerRoute(
  method: string,
  pattern: string,
  handler: RouteHandler
): void {
  const { regex, paramNames } = compilePattern(pattern);
  routes.push({
    method: method.toUpperCase(),
    pattern,
    regex,
    paramNames,
    handler,
  });
}

function setCorsHeaders(res: http.ServerResponse): void {
  const origin = process.env.CORS_ORIGIN || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function parseJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        aborted = true;
        reject(new AppError(413, 'El cuerpo de la petición excede el límite de 1 MB', 'PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      if (chunks.length === 0) {
        resolve(undefined);
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf-8').trim();
      if (!raw) {
        resolve(undefined);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new AppError(400, 'JSON inválido en el cuerpo de la petición', 'INVALID_JSON'));
      }
    });

    req.on('error', (err) => {
      if (!aborted) {
        reject(err);
      }
    });
  });
}

async function tryServeStatic(
  pathname: string,
  res: http.ServerResponse
): Promise<boolean> {
  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolvedPath = path.resolve(FRONTEND_DIR, relativePath);

  if (
    resolvedPath !== FRONTEND_DIR &&
    !resolvedPath.startsWith(FRONTEND_DIR + path.sep)
  ) {
    throw new AppError(403, 'Acceso denegado', 'FORBIDDEN_PATH');
  }

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(resolvedPath);
  } catch {
    return false;
  }

  const targetFile = stat.isDirectory()
    ? path.join(resolvedPath, 'index.html')
    : resolvedPath;

  if (
    targetFile !== FRONTEND_DIR &&
    !targetFile.startsWith(FRONTEND_DIR + path.sep)
  ) {
    throw new AppError(403, 'Acceso denegado', 'FORBIDDEN_PATH');
  }

  try {
    const content = await fs.promises.readFile(targetFile);
    const ext = path.extname(targetFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length,
    });
    res.end(content);
    return true;
  } catch {
    return false;
  }
}

async function handleRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<void> {
  setCorsHeaders(res);

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  const matchingPathRoutes: RegisteredRoute[] = [];
  let matchedRoute: RegisteredRoute | null = null;
  let matchedParams: Record<string, string> = {};

  for (const route of routes) {
    const match = route.regex.exec(pathname);
    if (match) {
      matchingPathRoutes.push(route);
      if (route.method === method && !matchedRoute) {
        matchedRoute = route;
        matchedParams = {};
        route.paramNames.forEach((name, idx) => {
          matchedParams[name] = match[idx + 1];
        });
      }
    }
  }

  if (matchedRoute) {
    if (matchedParams.id !== undefined) {
      validarObjectId(matchedParams.id, 'id');
    }

    const body =
      method === 'POST' || method === 'PUT' || method === 'PATCH'
        ? await parseJsonBody(req)
        : undefined;

    await matchedRoute.handler({
      req,
      res,
      method,
      path: pathname,
      query: parsedUrl.searchParams,
      params: matchedParams,
      body,
    });
    return;
  }

  if (matchingPathRoutes.length > 0) {
    const allow = Array.from(new Set(matchingPathRoutes.map((r) => r.method))).join(', ');
    res.setHeader('Allow', allow);
    sendJson(res, 405, {
      error: `Método ${method} no permitido para ${pathname}`,
      codigo: 'METHOD_NOT_ALLOWED',
    });
    return;
  }

  if (!pathname.startsWith('/api/') && (method === 'GET' || method === 'HEAD')) {
    const served = await tryServeStatic(pathname, res);
    if (served) {
      return;
    }
  }

  sendJson(res, 404, {
    error: `Ruta no encontrada: ${pathname}`,
    codigo: 'NOT_FOUND',
  });
}

/**
 * Crea la instancia de servidor HTTP nativo con manejo centralizado de errores.
 */
export function createServer(): http.Server {
  return http.createServer((req, res) => {
    handleRequest(req, res).catch((err: unknown) => {
      if (err instanceof AppError) {
        sendJson(res, err.statusCode, {
          error: err.message,
          ...(err.codigo ? { codigo: err.codigo } : {}),
          ...(err.detalles !== undefined ? { detalles: err.detalles } : {}),
        });
        return;
      }

      console.error('[HTTP Error]', err);
      if (!res.headersSent) {
        sendJson(res, 500, {
          error: 'Error interno del servidor',
          codigo: 'INTERNAL_SERVER_ERROR',
        });
      } else {
        res.end();
      }
    });
  });
}

/**
 * Inicia el servidor HTTP en el puerto indicado.
 */
export function startServer(port: number): Promise<http.Server> {
  const server = createServer();
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => {
      server.removeListener('error', reject);
      resolve(server);
    });
  });
}
