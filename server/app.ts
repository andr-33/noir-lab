import crypto from 'node:crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import {
  DEFAULT_FILTER_PARAMS,
  isValidImageMagic,
  processBlackAndWhiteImage,
} from './bwProcessor.ts';
import type { FilterParams } from './bwProcessor.ts';
import { getStore, MAX_CUSTOM_PRESETS, StoreError } from './store.ts';
import type { AuthUser } from './store.ts';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB per image
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NUMERIC_CODE_RE = /^[0-9]{4,8}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 40;

const COOKIE_SESSION = 'noir_session';
const COOKIE_VISITOR = 'noir_vid';
const COOKIE_EVENT_CODE = 'noir_event_code';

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

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

function appendSetCookie(res: Response, cookieStr: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieStr]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing.map(String), cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieStr]);
  }
}

function setTechnicalCookie(
  res: Response,
  name: string,
  value: string,
  maxAgeSeconds: number,
): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const encoded = encodeURIComponent(value);
  appendSetCookie(
    res,
    `${name}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`,
  );
}

function clearTechnicalCookie(res: Response, name: string): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  appendSetCookie(res, `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

function clampFloat(raw: unknown, fallback: number, min: number, max: number): number {
  const num =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw)
        : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const num =
    typeof raw === 'number'
      ? Math.trunc(raw)
      : typeof raw === 'string' && raw.trim() !== ''
        ? Math.trunc(Number(raw))
        : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function parseFilterParams(body: Record<string, unknown>): FilterParams {
  return {
    lift: clampFloat(body.lift, DEFAULT_FILTER_PARAMS.lift, 0.0, 0.3),
    gamma: clampFloat(body.gamma, DEFAULT_FILTER_PARAMS.gamma, 0.5, 1.5),
    contraste: clampFloat(body.contraste, DEFAULT_FILTER_PARAMS.contraste, 0.6, 2.2),
    punto_negro: clampFloat(body.punto_negro, DEFAULT_FILTER_PARAMS.punto_negro, 0.0, 0.2),
    intensidad: clampFloat(body.intensidad, DEFAULT_FILTER_PARAMS.intensidad, 0.0, 0.12),
    tamano_grano: clampFloat(body.tamano_grano, DEFAULT_FILTER_PARAMS.tamano_grano, 0.5, 2.5),
    max_lado: clampInt(body.max_lado, DEFAULT_FILTER_PARAMS.max_lado, 512, 2048),
    calidad_jpeg: clampInt(body.calidad_jpeg, DEFAULT_FILTER_PARAMS.calidad_jpeg, 60, 92),
    seed: clampInt(body.seed, DEFAULT_FILTER_PARAMS.seed, 0, 999999),
  };
}

export function createApiApp(): express.Express {
  const app = express();
  const store = getStore();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers on all API routes
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  async function resolveAuthUser(req: Request): Promise<AuthUser | null> {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[COOKIE_SESSION];
    if (!token) return null;
    return store.getUserFromToken(token);
  }

  async function hasEventAccess(
    req: Request,
    res: Response,
    user: AuthUser | null,
  ): Promise<boolean> {
    if (user) return true;
    const queryCode = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    if (queryCode && (await store.verifyEventCode(queryCode))) {
      setTechnicalCookie(res, COOKIE_EVENT_CODE, queryCode, 60 * 60 * 24);
      return true;
    }
    const cookies = parseCookies(req.headers.cookie);
    const cookieCode = cookies[COOKIE_EVENT_CODE];
    if (cookieCode && (await store.verifyEventCode(cookieCode))) {
      return true;
    }
    return false;
  }

  function getOrCreateVisitorId(req: Request, res: Response): string {
    const cookies = parseCookies(req.headers.cookie);
    const fromCookie = cookies[COOKIE_VISITOR];
    if (fromCookie && fromCookie.length >= 8 && fromCookie.length <= 64) {
      return fromCookie;
    }
    const fromHeader = req.headers['x-visitor-id'];
    if (
      typeof fromHeader === 'string' &&
      fromHeader.length >= 8 &&
      fromHeader.length <= 64
    ) {
      setTechnicalCookie(res, COOKIE_VISITOR, fromHeader, 60 * 60 * 24 * 30);
      return fromHeader;
    }
    const generated = crypto.randomUUID();
    setTechnicalCookie(res, COOKIE_VISITOR, generated, 60 * 60 * 24 * 30);
    return generated;
  }

  // --------------------------------------------------------------------------
  // Health
  // --------------------------------------------------------------------------
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', mode: store.mode });
  });

  // --------------------------------------------------------------------------
  // Auth (Admin & Photographer only; no public signup)
  // --------------------------------------------------------------------------
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    res.json({ user });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const { email, password } = (req.body ?? {}) as { email?: unknown; password?: unknown };
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Ingresa tu correo y contraseña.' });
      return;
    }

    const session = await store.login(email, password);
    if (!session) {
      res.status(401).json({ error: 'Credenciales inválidas.' });
      return;
    }

    setTechnicalCookie(res, COOKIE_SESSION, session.token, 60 * 60 * 24 * 7);
    res.json({ user: session.user });
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[COOKIE_SESSION]) {
      await store.logout(cookies[COOKIE_SESSION]);
    }
    clearTechnicalCookie(res, COOKIE_SESSION);
    res.json({ ok: true });
  });

  // --------------------------------------------------------------------------
  // Event Access Code (Guest QR / Modal)
  // --------------------------------------------------------------------------
  app.get('/api/event/status', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    const evt = await store.getActiveEvent();
    const queryCode = typeof req.query.code === 'string' ? req.query.code.trim() : '';

    let unlocked = Boolean(user);
    let invalidCode = false;

    if (!unlocked) {
      if (queryCode) {
        if (evt.accessCode === queryCode) {
          unlocked = true;
          setTechnicalCookie(res, COOKIE_EVENT_CODE, queryCode, 60 * 60 * 24);
        } else {
          invalidCode = true;
        }
      } else {
        const cookies = parseCookies(req.headers.cookie);
        if (cookies[COOKIE_EVENT_CODE] === evt.accessCode) {
          unlocked = true;
        }
      }
    }

    res.json({
      unlocked,
      invalidCode,
      eventName: evt.name,
      ...(user ? { accessCode: evt.accessCode } : {}),
    });
  });

  app.post('/api/event/verify', async (req: Request, res: Response) => {
    const { code } = (req.body ?? {}) as { code?: unknown };
    const clean = typeof code === 'string' ? code.trim() : '';
    if (!NUMERIC_CODE_RE.test(clean)) {
      res.status(400).json({ error: 'Ingresa un código numérico válido (4 a 8 dígitos).' });
      return;
    }

    const ok = await store.verifyEventCode(clean);
    if (!ok) {
      res.status(401).json({ error: 'Código de evento incorrecto.' });
      return;
    }

    const evt = await store.getActiveEvent();
    setTechnicalCookie(res, COOKIE_EVENT_CODE, clean, 60 * 60 * 24);
    res.json({ unlocked: true, eventName: evt.name });
  });

  // --------------------------------------------------------------------------
  // Gallery & Studio Images
  // --------------------------------------------------------------------------
  app.get('/api/images', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    const allowed = await hasEventAccess(req, res, user);
    if (!allowed) {
      res.status(403).json({ error: 'Se requiere el código del evento para ver la galería.' });
      return;
    }

    const isStaff = Boolean(user);
    const images = await store.listPhotos(isStaff);
    const evt = await store.getActiveEvent();

    res.json({
      images,
      eventName: evt.name,
      canCompare: isStaff,
      canDelete: isStaff,
    });
  });

  const handleUpload = async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Inicia sesión como fotógrafo o administrador.' });
      return;
    }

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
        res.status(400).json({ error: 'No se pudo recibir el archivo enviado.' });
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

      try {
        const result = await processBlackAndWhiteImage(file.buffer, params);
        const stored = await store.createPhoto({
          uploadedBy: user.id,
          width: result.width,
          height: result.height,
          params,
          processedBuffer: result.processedBuffer,
          originalBuffer: result.originalBuffer,
        });

        res.status(201).json({ image: stored });
      } catch (err) {
        if (err instanceof StoreError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(422).json({
          error: 'No fue posible decodificar o procesar la imagen enviada.',
        });
      }
    });
  };

  app.post('/api/images/upload', handleUpload);
  app.post('/api/images/process', handleUpload);

  app.get('/api/images/:id/processed', async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }

    const buffer = await store.getPhotoBuffer(id, 'processed');
    if (!buffer) {
      res.status(404).json({ error: 'Imagen no encontrada.' });
      return;
    }

    const isDownload = req.query.download === '1';
    if (isDownload) {
      await store.recordDownload(id);
    }

    const disposition = isDownload ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="noirlab-${id.slice(0, 8)}.jpg"`,
    );
    res.setHeader('Cache-Control', isDownload ? 'no-store' : 'public, max-age=3600');
    res.send(buffer);
  });

  app.get('/api/images/:id/original', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user) {
      res.status(403).json({ error: 'Solo el equipo autorizado puede comparar originales.' });
      return;
    }

    const { id } = req.params;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }

    const buffer = await store.getPhotoBuffer(id, 'original');
    if (!buffer) {
      res.status(404).json({ error: 'Imagen no encontrada.' });
      return;
    }

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Content-Disposition', `inline; filename="original-${id.slice(0, 8)}.jpg"`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(buffer);
  });

  app.post('/api/images/:id/download', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    const allowed = await hasEventAccess(req, res, user);
    if (!allowed) {
      res.status(403).json({ error: 'Acceso de evento requerido.' });
      return;
    }

    const { id } = req.params;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }

    const downloads = await store.recordDownload(id);
    if (downloads === null) {
      res.status(404).json({ error: 'Imagen no encontrada.' });
      return;
    }

    res.json({ downloads });
  });

  app.delete('/api/images/:id', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'No autorizado para eliminar fotografías.' });
      return;
    }

    const { id } = req.params;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de imagen inválido.' });
      return;
    }

    const removed = await store.deletePhoto(id);
    if (!removed) {
      res.status(404).json({ error: 'Imagen no encontrada.' });
      return;
    }

    res.json({ deleted: id });
  });

  // --------------------------------------------------------------------------
  // Analytics & Optional Post-Download Feedback
  // --------------------------------------------------------------------------
  app.post('/api/analytics/view', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    const allowed = await hasEventAccess(req, res, user);
    if (!allowed) {
      res.status(403).json({ error: 'Acceso de evento requerido.' });
      return;
    }

    const visitorId = getOrCreateVisitorId(req, res);
    await store.recordGalleryView(visitorId);
    res.status(201).json({ ok: true });
  });

  app.post('/api/feedback', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    const allowed = await hasEventAccess(req, res, user);
    if (!allowed) {
      res.status(403).json({ error: 'Acceso de evento requerido.' });
      return;
    }

    const { photoId, rating, comment } = (req.body ?? {}) as {
      photoId?: unknown;
      rating?: unknown;
      comment?: unknown;
    };

    const parsedRating = clampInt(rating, 0, 1, 5);
    if (parsedRating < 1 || parsedRating > 5) {
      res.status(400).json({ error: 'Selecciona una calificación entre 1 y 5.' });
      return;
    }

    const validPhotoId =
      typeof photoId === 'string' && UUID_RE.test(photoId) ? photoId : null;
    const cleanComment =
      typeof comment === 'string'
        ? comment.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 500)
        : '';

    const visitorId = getOrCreateVisitorId(req, res);

    try {
      const saved = await store.createFeedback({
        photoId: validPhotoId,
        visitorId,
        rating: parsedRating,
        comment: cleanComment,
      });
      res.status(201).json({ feedback: saved });
    } catch (err) {
      if (err instanceof StoreError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'No se pudo enviar tu opinión.' });
    }
  });

  // --------------------------------------------------------------------------
  // Studio Custom Presets (Max 3 per staff user)
  // --------------------------------------------------------------------------
  app.get('/api/presets', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Inicia sesión para ver tus presets.' });
      return;
    }

    const presets = await store.listCustomPresets(user.id);
    res.json({ presets, maxCustomPresets: MAX_CUSTOM_PRESETS });
  });

  app.post('/api/presets', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Inicia sesión para guardar presets.' });
      return;
    }

    const body = (req.body ?? {}) as { label?: unknown; params?: Record<string, unknown> };
    const cleanLabel =
      typeof body.label === 'string'
        ? body.label.replace(/[\x00-\x1f\x7f<>"'`]+/g, '').trim().slice(0, 32)
        : '';

    if (!cleanLabel) {
      res.status(400).json({ error: 'Ingresa un nombre para el preset.' });
      return;
    }

    const params = parseFilterParams(body.params ?? {});

    try {
      const preset = await store.createCustomPreset(user.id, cleanLabel, params);
      res.status(201).json({ preset });
    } catch (err) {
      if (err instanceof StoreError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'No se pudo guardar el preset.' });
    }
  });

  app.delete('/api/presets/:id', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Inicia sesión para eliminar presets.' });
      return;
    }

    const { id } = req.params;
    if (!UUID_RE.test(id)) {
      res.status(400).json({ error: 'Identificador de preset inválido.' });
      return;
    }

    const deleted = await store.deleteCustomPreset(user.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Preset no encontrado.' });
      return;
    }

    res.json({ deleted: id });
  });

  // --------------------------------------------------------------------------
  // Admin Dashboard & Photographer Management
  // --------------------------------------------------------------------------
  app.get('/api/admin/dashboard', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Acceso restringido a administradores.' });
      return;
    }

    const [metrics, feedback, photographers, activeEvent] = await Promise.all([
      store.getDashboardMetrics(),
      store.listFeedback(),
      store.listPhotographers(),
      store.getActiveEvent(),
    ]);

    res.json({
      metrics,
      feedback,
      photographers,
      activeEvent,
      storageMode: store.mode,
    });
  });

  app.post('/api/admin/photographers', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Acceso restringido a administradores.' });
      return;
    }

    const { name, email, password } = (req.body ?? {}) as {
      name?: unknown;
      email?: unknown;
      password?: unknown;
    };

    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!cleanName) {
      res.status(400).json({ error: 'Ingresa el nombre del fotógrafo.' });
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    try {
      const photographer = await store.createPhotographer({
        name: cleanName,
        email: cleanEmail,
        password: cleanPassword,
      });
      res.status(201).json({ photographer });
    } catch (err) {
      if (err instanceof StoreError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'No se pudo crear la cuenta de fotógrafo.' });
    }
  });

  app.patch('/api/admin/event', async (req: Request, res: Response) => {
    const user = await resolveAuthUser(req);
    if (!user || user.role !== 'admin') {
      res.status(403).json({ error: 'Acceso restringido a administradores.' });
      return;
    }

    const { name, accessCode } = (req.body ?? {}) as {
      name?: unknown;
      accessCode?: unknown;
    };

    const patch: { name?: string; accessCode?: string } = {};
    if (typeof name === 'string' && name.trim()) {
      patch.name = name.trim().slice(0, 80);
    }
    if (typeof accessCode === 'string') {
      const cleanCode = accessCode.trim();
      if (!NUMERIC_CODE_RE.test(cleanCode)) {
        res.status(400).json({ error: 'El código del evento debe tener entre 4 y 8 dígitos.' });
        return;
      }
      patch.accessCode = cleanCode;
    }

    if (!patch.name && !patch.accessCode) {
      res.status(400).json({ error: 'No hay cambios para guardar.' });
      return;
    }

    try {
      const activeEvent = await store.updateActiveEvent(patch);
      res.json({ activeEvent });
    } catch (err) {
      if (err instanceof StoreError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'No se pudo actualizar el evento.' });
    }
  });

  return app;
}
