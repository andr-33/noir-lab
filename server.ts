import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import http from 'node:http';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_FILTER_PARAMS,
  isValidImageMagic,
  processBlackAndWhiteImage,
} from './server/bwProcessor.ts';
import type { FilterParams } from './server/bwProcessor.ts';
import { InMemoryImageStore } from './server/memoryStore.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 6001;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB por imagen
const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

const store = new InMemoryImageStore();
const rateLimitMap = new Map<string, number[]>();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
    fields: 16,
  },
});

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(ip) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitMap.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitMap.set(ip, timestamps);
  return false;
}

function clampFloat(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  const parsed = Math.trunc(Number(raw));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function sanitizeTitle(rawTitle: unknown, fallbackFilename?: string): string {
  let source = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  if (!source && fallbackFilename) {
    const base = path.basename(fallbackFilename);
    source = base.replace(/\.[^.]+$/, '');
  }
  const cleaned = source.replace(/[\x00-\x1f\x7f<>"'`]+/g, '').trim();
  return cleaned ? cleaned.slice(0, 80) : 'Sin título';
}

function parseFilterParams(body: Record<string, unknown>): FilterParams {
  return {
    lift: clampFloat(body.lift, DEFAULT_FILTER_PARAMS.lift, 0.0, 0.3),
    gamma: clampFloat(body.gamma, DEFAULT_FILTER_PARAMS.gamma, 0.5, 1.5),
    contraste: clampFloat(body.contraste, DEFAULT_FILTER_PARAMS.contraste, 0.6, 2.2),
    punto_negro: clampFloat(body.punto_negro, DEFAULT_FILTER_PARAMS.punto_negro, 0.0, 0.2),
    intensidad: clampFloat(body.intensidad, DEFAULT_FILTER_PARAMS.intensidad, 0.0, 0.12),
    tamano_grano: clampFloat(body.tamano_grano, DEFAULT_FILTER_PARAMS.tamano_grano, 0.5, 2.5),
    max_lado: clampInt(body.max_lado, DEFAULT_FILTER_PARAMS.max_lado, 512, 3072),
    calidad_jpeg: clampInt(body.calidad_jpeg, DEFAULT_FILTER_PARAMS.calidad_jpeg, 60, 96),
    seed: clampInt(body.seed, DEFAULT_FILTER_PARAMS.seed, 0, 999999),
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Cabeceras básicas de seguridad en todas las rutas API
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', storage: store.stats() });
  });

  app.get('/api/images', (_req: Request, res: Response) => {
    res.json({
      images: store.listMetadata(),
      storage: store.stats(),
    });
  });

  const handleUpload = (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Demasiadas solicitudes de procesamiento. Inténtalo nuevamente en un minuto.',
      });
      return;
    }

    upload.single('image')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'La imagen supera el límite máximo permitido de 15 MB.',
          });
          return;
        }
        res.status(400).json({
          error: 'No se pudo recibir el archivo enviado.',
        });
        return;
      }

      const file = req.file;
      if (!file || !file.buffer || file.buffer.length === 0) {
        res.status(400).json({
          error: "No se adjuntó ninguna imagen válida en el campo 'image'.",
        });
        return;
      }

      if (!isValidImageMagic(file.buffer)) {
        res.status(415).json({
          error: 'Formato no admitido. Solo se permiten imágenes JPEG, PNG o WebP válidas.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const params = parseFilterParams(body);
      const title = sanitizeTitle(body.title, file.originalname);

      try {
        const result = await processBlackAndWhiteImage(file.buffer, params);
        const stored = store.add({
          title,
          width: result.width,
          height: result.height,
          params,
          processedBuffer: result.processedBuffer,
          originalBuffer: result.originalBuffer,
        });

        res.status(201).json({
          image: stored,
          storage: store.stats(),
        });
      } catch {
        res.status(422).json({
          error: 'No fue posible decodificar o procesar la imagen enviada.',
        });
      }
    });
  };

  app.post('/api/images/upload', handleUpload);
  app.post('/api/images/process', handleUpload);

  app.get('/api/images/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    if (!UUID_V4_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }
    const item = store.get(id);
    if (!item) {
      res.status(404).json({ error: 'Imagen no encontrada en memoria.' });
      return;
    }
    res.json({
      image: {
        id: item.id,
        title: item.title,
        width: item.width,
        height: item.height,
        sizeBytes: item.sizeBytes,
        createdAt: item.createdAt,
        params: item.params,
        processedUrl: item.processedUrl,
        originalUrl: item.originalUrl,
      },
    });
  });

  app.get('/api/images/:id/processed', (req: Request, res: Response) => {
    const { id } = req.params;
    if (!UUID_V4_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }
    const item = store.get(id);
    if (!item) {
      res.status(404).json({ error: 'Imagen no encontrada en memoria.' });
      return;
    }

    const isDownload = req.query.download === '1';
    const disposition = isDownload ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Content-Disposition', `${disposition}; filename="noir-lab-${id.slice(0, 8)}.jpg"`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(item.processedBuffer);
  });

  app.get('/api/images/:id/original', (req: Request, res: Response) => {
    const { id } = req.params;
    if (!UUID_V4_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }
    const item = store.get(id);
    if (!item) {
      res.status(404).json({ error: 'Imagen no encontrada en memoria.' });
      return;
    }

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Content-Disposition', `inline; filename="original-${id.slice(0, 8)}.jpg"`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(item.originalBuffer);
  });

  app.delete('/api/images/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    if (!UUID_V4_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }
    const removed = store.delete(id);
    if (!removed) {
      res.status(404).json({ error: 'Imagen no encontrada en memoria.' });
      return;
    }
    res.json({ deleted: id, storage: store.stats() });
  });

  app.delete('/api/images', (_req: Request, res: Response) => {
    const cleared = store.clear();
    res.json({ cleared, storage: store.stats() });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Noir Lab server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
