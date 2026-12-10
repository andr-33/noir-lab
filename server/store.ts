import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { FilterParams } from './bwProcessor.ts';

export type UserRole = 'admin' | 'photographer';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface StaffProfile extends AuthUser {
  createdAt: string;
}

export interface ActiveEvent {
  id: number;
  name: string;
  accessCode: string;
  updatedAt: string;
}

export interface PhotoRecord {
  id: string;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: string;
  params: FilterParams;
  processedUrl: string;
  originalUrl?: string;
  downloads: number;
}

export interface FeedbackItem {
  id: string;
  photoId: string | null;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CustomPreset {
  id: string;
  label: string;
  params: FilterParams;
  createdAt: string;
}

export interface DashboardMetrics {
  uploadedPhotos: number;
  totalDownloads: number;
  totalViews: number;
  uniqueViews: number;
}

export interface NoirLabStore {
  readonly mode: 'supabase' | 'local';
  login(email: string, password: string): Promise<{ token: string; user: AuthUser } | null>;
  getUserFromToken(token: string): Promise<AuthUser | null>;
  logout(token: string): Promise<void>;
  createPhotographer(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<StaffProfile>;
  listPhotographers(): Promise<StaffProfile[]>;

  getActiveEvent(): Promise<ActiveEvent>;
  verifyEventCode(code: string): Promise<boolean>;
  updateActiveEvent(input: { name?: string; accessCode?: string }): Promise<ActiveEvent>;

  listPhotos(includeOriginal: boolean): Promise<PhotoRecord[]>;
  getPhoto(id: string, includeOriginal: boolean): Promise<PhotoRecord | null>;
  getPhotoBuffer(id: string, variant: 'processed' | 'original'): Promise<Buffer | null>;
  createPhoto(input: {
    uploadedBy: string | null;
    width: number;
    height: number;
    params: FilterParams;
    processedBuffer: Buffer;
    originalBuffer: Buffer;
  }): Promise<PhotoRecord>;
  deletePhoto(id: string): Promise<boolean>;
  recordDownload(id: string): Promise<number | null>;

  recordGalleryView(visitorId: string): Promise<void>;
  createFeedback(input: {
    photoId?: string | null;
    visitorId?: string | null;
    rating: number;
    comment?: string;
  }): Promise<FeedbackItem>;
  listFeedback(): Promise<FeedbackItem[]>;
  getDashboardMetrics(): Promise<DashboardMetrics>;

  listCustomPresets(userId: string): Promise<CustomPreset[]>;
  createCustomPreset(
    userId: string,
    label: string,
    params: FilterParams,
  ): Promise<CustomPreset>;
  deleteCustomPreset(userId: string, presetId: string): Promise<boolean>;
}

export const MAX_CUSTOM_PRESETS = 3;

export class StoreError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

// ============================================================================
// Supabase Store (Production: Postgres + Storage + Auth)
// ============================================================================

interface PhotoRow {
  id: string;
  width: number;
  height: number;
  size_bytes: number;
  params: FilterParams;
  processed_path: string;
  original_path: string;
  downloads: number;
  created_at: string;
}

class SupabaseStore implements NoirLabStore {
  readonly mode = 'supabase' as const;
  private readonly admin: SupabaseClient;
  private readonly anon: SupabaseClient;
  private readonly bucket: string;

  constructor(url: string, anonKey: string, serviceRoleKey: string, bucket: string) {
    this.admin = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    this.anon = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    this.bucket = bucket;
  }

  async login(
    email: string,
    password: string,
  ): Promise<{ token: string; user: AuthUser } | null> {
    const { data, error } = await this.anon.auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) {
      return null;
    }

    const profile = await this.getProfileById(data.user.id);
    if (!profile) {
      return null;
    }

    return {
      token: data.session.access_token,
      user: profile,
    };
  }

  async getUserFromToken(token: string): Promise<AuthUser | null> {
    if (!token) return null;
    const { data, error } = await this.admin.auth.getUser(token);
    if (error || !data.user) return null;
    return this.getProfileById(data.user.id);
  }

  async logout(_token: string): Promise<void> {
    // JWT cookie is cleared on client; stateless verification requires no server state
  }

  private async getProfileById(id: string): Promise<AuthUser | null> {
    const { data, error } = await this.admin
      .from('profiles')
      .select('id, name, email, role')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    if (data.role !== 'admin' && data.role !== 'photographer') return null;

    return {
      id: data.id,
      name: data.name,
      email: data.email,
      role: data.role,
    };
  }

  async createPhotographer(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<StaffProfile> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const { data: created, error: authErr } = await this.admin.auth.admin.createUser({
      email: normalizedEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: { name: input.name.trim() },
      app_metadata: { role: 'photographer' },
    });

    if (authErr || !created.user) {
      const msg =
        authErr?.message?.toLowerCase().includes('already')
          ? 'Ya existe una cuenta registrada con ese correo.'
          : authErr?.message || 'No se pudo crear la cuenta de fotógrafo.';
      throw new StoreError(msg, 409);
    }

    const { data: profile, error: profErr } = await this.admin
      .from('profiles')
      .insert({
        id: created.user.id,
        name: input.name.trim(),
        email: normalizedEmail,
        role: 'photographer',
      })
      .select('id, name, email, role, created_at')
      .single();

    if (profErr || !profile) {
      await this.admin.auth.admin.deleteUser(created.user.id);
      throw new StoreError('No se pudo guardar el perfil del fotógrafo.', 500);
    }

    return {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      role: 'photographer',
      createdAt: profile.created_at,
    };
  }

  async listPhotographers(): Promise<StaffProfile[]> {
    const { data, error } = await this.admin
      .from('profiles')
      .select('id, name, email, role, created_at')
      .eq('role', 'photographer')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: 'photographer' as const,
      createdAt: row.created_at,
    }));
  }

  async getActiveEvent(): Promise<ActiveEvent> {
    const { data, error } = await this.admin
      .from('active_event')
      .select('id, name, access_code, updated_at')
      .eq('id', 1)
      .single();

    if (error || !data) {
      return {
        id: 1,
        name: 'NoirLab Live',
        accessCode: process.env.DEFAULT_EVENT_CODE || '2026',
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      id: data.id,
      name: data.name,
      accessCode: data.access_code,
      updatedAt: data.updated_at,
    };
  }

  async verifyEventCode(code: string): Promise<boolean> {
    const evt = await this.getActiveEvent();
    return evt.accessCode === code.trim();
  }

  async updateActiveEvent(input: {
    name?: string;
    accessCode?: string;
  }): Promise<ActiveEvent> {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.accessCode !== undefined) patch.access_code = input.accessCode.trim();

    const { data, error } = await this.admin
      .from('active_event')
      .update(patch)
      .eq('id', 1)
      .select('id, name, access_code, updated_at')
      .single();

    if (error || !data) {
      throw new StoreError('No se pudo actualizar el evento activo.', 500);
    }

    return {
      id: data.id,
      name: data.name,
      accessCode: data.access_code,
      updatedAt: data.updated_at,
    };
  }

  private toPhotoRecord(row: PhotoRow, includeOriginal: boolean): PhotoRecord {
    const processedUrl = this.admin.storage
      .from(this.bucket)
      .getPublicUrl(row.processed_path).data.publicUrl;

    const record: PhotoRecord = {
      id: row.id,
      width: row.width,
      height: row.height,
      sizeBytes: row.size_bytes,
      createdAt: row.created_at,
      params: row.params,
      processedUrl,
      downloads: row.downloads ?? 0,
    };

    if (includeOriginal) {
      record.originalUrl = this.admin.storage
        .from(this.bucket)
        .getPublicUrl(row.original_path).data.publicUrl;
    }

    return record;
  }

  async listPhotos(includeOriginal: boolean): Promise<PhotoRecord[]> {
    const { data, error } = await this.admin
      .from('photos')
      .select('*')
      .eq('event_id', 1)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return (data as PhotoRow[]).map((row) => this.toPhotoRecord(row, includeOriginal));
  }

  async getPhoto(id: string, includeOriginal: boolean): Promise<PhotoRecord | null> {
    const { data, error } = await this.admin
      .from('photos')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    return this.toPhotoRecord(data as PhotoRow, includeOriginal);
  }

  async getPhotoBuffer(
    id: string,
    variant: 'processed' | 'original',
  ): Promise<Buffer | null> {
    const { data: row, error } = await this.admin
      .from('photos')
      .select('processed_path, original_path')
      .eq('id', id)
      .maybeSingle();

    if (error || !row) return null;
    const storagePath = variant === 'processed' ? row.processed_path : row.original_path;
    const { data: blob, error: dlErr } = await this.admin.storage
      .from(this.bucket)
      .download(storagePath);

    if (dlErr || !blob) return null;
    const arrayBuffer = await blob.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async createPhoto(input: {
    uploadedBy: string | null;
    width: number;
    height: number;
    params: FilterParams;
    processedBuffer: Buffer;
    originalBuffer: Buffer;
  }): Promise<PhotoRecord> {
    const id = crypto.randomUUID();
    const processedPath = `processed/${id}.jpg`;
    const originalPath = `original/${id}.jpg`;

    const [procUpload, origUpload] = await Promise.all([
      this.admin.storage.from(this.bucket).upload(processedPath, input.processedBuffer, {
        contentType: 'image/jpeg',
        cacheControl: '31536000',
        upsert: false,
      }),
      this.admin.storage.from(this.bucket).upload(originalPath, input.originalBuffer, {
        contentType: 'image/jpeg',
        cacheControl: '31536000',
        upsert: false,
      }),
    ]);

    if (procUpload.error || origUpload.error) {
      await this.admin.storage.from(this.bucket).remove([processedPath, originalPath]);
      throw new StoreError('No se pudo subir la imagen a Supabase Storage.', 500);
    }

    const { data: inserted, error: dbErr } = await this.admin
      .from('photos')
      .insert({
        id,
        event_id: 1,
        uploaded_by: input.uploadedBy,
        width: input.width,
        height: input.height,
        size_bytes: input.processedBuffer.length,
        params: input.params,
        processed_path: processedPath,
        original_path: originalPath,
      })
      .select('*')
      .single();

    if (dbErr || !inserted) {
      await this.admin.storage.from(this.bucket).remove([processedPath, originalPath]);
      throw new StoreError('No se pudo registrar la fotografía en la base de datos.', 500);
    }

    return this.toPhotoRecord(inserted as PhotoRow, true);
  }

  async deletePhoto(id: string): Promise<boolean> {
    const { data: row, error: fetchErr } = await this.admin
      .from('photos')
      .select('processed_path, original_path')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !row) return false;

    const { error: delErr } = await this.admin.from('photos').delete().eq('id', id);
    if (delErr) return false;

    await this.admin.storage
      .from(this.bucket)
      .remove([row.processed_path, row.original_path]);
    return true;
  }

  async recordDownload(id: string): Promise<number | null> {
    const { data, error } = await this.admin.rpc('increment_photo_downloads', {
      p_photo_id: id,
    });
    if (error || typeof data !== 'number') return null;
    return data;
  }

  async recordGalleryView(visitorId: string): Promise<void> {
    await this.admin.from('gallery_views').insert({
      event_id: 1,
      visitor_id: visitorId,
    });
  }

  async createFeedback(input: {
    photoId?: string | null;
    visitorId?: string | null;
    rating: number;
    comment?: string;
  }): Promise<FeedbackItem> {
    const { data, error } = await this.admin
      .from('feedback')
      .insert({
        event_id: 1,
        photo_id: input.photoId || null,
        visitor_id: input.visitorId || null,
        rating: input.rating,
        comment: input.comment?.trim() || '',
      })
      .select('id, photo_id, rating, comment, created_at')
      .single();

    if (error || !data) {
      throw new StoreError('No se pudo guardar tu comentario.', 500);
    }

    return {
      id: data.id,
      photoId: data.photo_id,
      rating: data.rating,
      comment: data.comment || '',
      createdAt: data.created_at,
    };
  }

  async listFeedback(): Promise<FeedbackItem[]> {
    const { data, error } = await this.admin
      .from('feedback')
      .select('id, photo_id, rating, comment, created_at')
      .eq('event_id', 1)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      photoId: row.photo_id,
      rating: row.rating,
      comment: row.comment || '',
      createdAt: row.created_at,
    }));
  }

  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const [photosRes, viewsRes] = await Promise.all([
      this.admin.from('photos').select('downloads').eq('event_id', 1),
      this.admin.from('gallery_views').select('visitor_id').eq('event_id', 1),
    ]);

    const photoRows = photosRes.data ?? [];
    const viewRows = viewsRes.data ?? [];

    const uploadedPhotos = photoRows.length;
    const totalDownloads = photoRows.reduce(
      (sum, row) => sum + (typeof row.downloads === 'number' ? row.downloads : 0),
      0,
    );
    const totalViews = viewRows.length;
    const uniqueViews = new Set(viewRows.map((row) => row.visitor_id)).size;

    return {
      uploadedPhotos,
      totalDownloads,
      totalViews,
      uniqueViews,
    };
  }

  async listCustomPresets(userId: string): Promise<CustomPreset[]> {
    const { data, error } = await this.admin
      .from('custom_presets')
      .select('id, label, params, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      label: row.label,
      params: row.params as FilterParams,
      createdAt: row.created_at,
    }));
  }

  async createCustomPreset(
    userId: string,
    label: string,
    params: FilterParams,
  ): Promise<CustomPreset> {
    const existing = await this.listCustomPresets(userId);
    if (existing.length >= MAX_CUSTOM_PRESETS) {
      throw new StoreError(
        `Solo puedes guardar hasta ${MAX_CUSTOM_PRESETS} presets personalizados.`,
        400,
      );
    }

    const { data, error } = await this.admin
      .from('custom_presets')
      .insert({
        user_id: userId,
        label: label.trim().slice(0, 32),
        params,
      })
      .select('id, label, params, created_at')
      .single();

    if (error || !data) {
      throw new StoreError('No se pudo guardar el preset personalizado.', 500);
    }

    return {
      id: data.id,
      label: data.label,
      params: data.params as FilterParams,
      createdAt: data.created_at,
    };
  }

  async deleteCustomPreset(userId: string, presetId: string): Promise<boolean> {
    const { error, count } = await this.admin
      .from('custom_presets')
      .delete({ count: 'exact' })
      .eq('id', presetId)
      .eq('user_id', userId);

    return !error && (count ?? 0) > 0;
  }
}

// ============================================================================
// Local Dev Store (Fallback when SUPABASE_URL is not configured)
// ============================================================================

interface LocalStaffRecord extends StaffProfile {
  passwordHash: string;
}

interface LocalPhotoRecord extends PhotoRecord {
  processedBuffer: Buffer;
  originalBuffer: Buffer;
}

function hashLocalPassword(password: string): string {
  return crypto.createHash('sha256').update(`noirlab-local:${password}`).digest('hex');
}

class LocalDevStore implements NoirLabStore {
  readonly mode = 'local' as const;
  private readonly staff = new Map<string, LocalStaffRecord>();
  private readonly sessions = new Map<string, string>();
  private readonly photos = new Map<string, LocalPhotoRecord>();
  private readonly views: Array<{ visitorId: string; createdAt: string }> = [];
  private readonly feedbackList: FeedbackItem[] = [];
  private readonly presetsByUser = new Map<string, CustomPreset[]>();
  private activeEvent: ActiveEvent;

  constructor() {
    const adminEmail = (process.env.LOCAL_ADMIN_EMAIL || 'admin@noirlab.local').toLowerCase();
    const adminPassword = process.env.LOCAL_ADMIN_PASSWORD || 'admin123';
    const adminId = crypto.randomUUID();
    this.staff.set(adminId, {
      id: adminId,
      name: 'Admin',
      email: adminEmail,
      role: 'admin',
      createdAt: new Date().toISOString(),
      passwordHash: hashLocalPassword(adminPassword),
    });

    this.activeEvent = {
      id: 1,
      name: 'NoirLab Live',
      accessCode: process.env.DEFAULT_EVENT_CODE || '2026',
      updatedAt: new Date().toISOString(),
    };
  }

  async login(
    email: string,
    password: string,
  ): Promise<{ token: string; user: AuthUser } | null> {
    const normalized = email.trim().toLowerCase();
    const hash = hashLocalPassword(password);
    for (const user of this.staff.values()) {
      if (user.email === normalized && user.passwordHash === hash) {
        const token = crypto.randomBytes(32).toString('hex');
        this.sessions.set(token, user.id);
        return {
          token,
          user: { id: user.id, name: user.name, email: user.email, role: user.role },
        };
      }
    }
    return null;
  }

  async getUserFromToken(token: string): Promise<AuthUser | null> {
    const userId = this.sessions.get(token);
    if (!userId) return null;
    const user = this.staff.get(userId);
    if (!user) return null;
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }

  async logout(token: string): Promise<void> {
    this.sessions.delete(token);
  }

  async createPhotographer(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<StaffProfile> {
    const normalized = input.email.trim().toLowerCase();
    for (const user of this.staff.values()) {
      if (user.email === normalized) {
        throw new StoreError('Ya existe una cuenta registrada con ese correo.', 409);
      }
    }
    const id = crypto.randomUUID();
    const record: LocalStaffRecord = {
      id,
      name: input.name.trim(),
      email: normalized,
      role: 'photographer',
      createdAt: new Date().toISOString(),
      passwordHash: hashLocalPassword(input.password),
    };
    this.staff.set(id, record);
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
      createdAt: record.createdAt,
    };
  }

  async listPhotographers(): Promise<StaffProfile[]> {
    return Array.from(this.staff.values())
      .filter((u) => u.role === 'photographer')
      .reverse()
      .map(({ id, name, email, role, createdAt }) => ({ id, name, email, role, createdAt }));
  }

  async getActiveEvent(): Promise<ActiveEvent> {
    return { ...this.activeEvent };
  }

  async verifyEventCode(code: string): Promise<boolean> {
    return this.activeEvent.accessCode === code.trim();
  }

  async updateActiveEvent(input: {
    name?: string;
    accessCode?: string;
  }): Promise<ActiveEvent> {
    if (input.name !== undefined) this.activeEvent.name = input.name.trim();
    if (input.accessCode !== undefined) this.activeEvent.accessCode = input.accessCode.trim();
    this.activeEvent.updatedAt = new Date().toISOString();
    return { ...this.activeEvent };
  }

  private toPublicRecord(rec: LocalPhotoRecord, includeOriginal: boolean): PhotoRecord {
    const out: PhotoRecord = {
      id: rec.id,
      width: rec.width,
      height: rec.height,
      sizeBytes: rec.sizeBytes,
      createdAt: rec.createdAt,
      params: { ...rec.params },
      processedUrl: rec.processedUrl,
      downloads: rec.downloads,
    };
    if (includeOriginal) {
      out.originalUrl = rec.originalUrl;
    }
    return out;
  }

  async listPhotos(includeOriginal: boolean): Promise<PhotoRecord[]> {
    return Array.from(this.photos.values())
      .reverse()
      .map((p) => this.toPublicRecord(p, includeOriginal));
  }

  async getPhoto(id: string, includeOriginal: boolean): Promise<PhotoRecord | null> {
    const found = this.photos.get(id);
    if (!found) return null;
    return this.toPublicRecord(found, includeOriginal);
  }

  async getPhotoBuffer(
    id: string,
    variant: 'processed' | 'original',
  ): Promise<Buffer | null> {
    const found = this.photos.get(id);
    if (!found) return null;
    return variant === 'processed' ? found.processedBuffer : found.originalBuffer;
  }

  async createPhoto(input: {
    uploadedBy: string | null;
    width: number;
    height: number;
    params: FilterParams;
    processedBuffer: Buffer;
    originalBuffer: Buffer;
  }): Promise<PhotoRecord> {
    const id = crypto.randomUUID();
    const record: LocalPhotoRecord = {
      id,
      width: input.width,
      height: input.height,
      sizeBytes: input.processedBuffer.length,
      createdAt: new Date().toISOString(),
      params: { ...input.params },
      processedUrl: `/api/images/${id}/processed`,
      originalUrl: `/api/images/${id}/original`,
      downloads: 0,
      processedBuffer: input.processedBuffer,
      originalBuffer: input.originalBuffer,
    };
    this.photos.set(id, record);
    return this.toPublicRecord(record, true);
  }

  async deletePhoto(id: string): Promise<boolean> {
    return this.photos.delete(id);
  }

  async recordDownload(id: string): Promise<number | null> {
    const found = this.photos.get(id);
    if (!found) return null;
    found.downloads += 1;
    return found.downloads;
  }

  async recordGalleryView(visitorId: string): Promise<void> {
    this.views.push({ visitorId, createdAt: new Date().toISOString() });
  }

  async createFeedback(input: {
    photoId?: string | null;
    visitorId?: string | null;
    rating: number;
    comment?: string;
  }): Promise<FeedbackItem> {
    const item: FeedbackItem = {
      id: crypto.randomUUID(),
      photoId: input.photoId || null,
      rating: input.rating,
      comment: input.comment?.trim() || '',
      createdAt: new Date().toISOString(),
    };
    this.feedbackList.unshift(item);
    return item;
  }

  async listFeedback(): Promise<FeedbackItem[]> {
    return [...this.feedbackList];
  }

  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const photosArr = Array.from(this.photos.values());
    return {
      uploadedPhotos: photosArr.length,
      totalDownloads: photosArr.reduce((acc, p) => acc + p.downloads, 0),
      totalViews: this.views.length,
      uniqueViews: new Set(this.views.map((v) => v.visitorId)).size,
    };
  }

  async listCustomPresets(userId: string): Promise<CustomPreset[]> {
    return [...(this.presetsByUser.get(userId) ?? [])];
  }

  async createCustomPreset(
    userId: string,
    label: string,
    params: FilterParams,
  ): Promise<CustomPreset> {
    const list = this.presetsByUser.get(userId) ?? [];
    if (list.length >= MAX_CUSTOM_PRESETS) {
      throw new StoreError(
        `Solo puedes guardar hasta ${MAX_CUSTOM_PRESETS} presets personalizados.`,
        400,
      );
    }
    const preset: CustomPreset = {
      id: crypto.randomUUID(),
      label: label.trim().slice(0, 32),
      params: { ...params },
      createdAt: new Date().toISOString(),
    };
    list.push(preset);
    this.presetsByUser.set(userId, list);
    return preset;
  }

  async deleteCustomPreset(userId: string, presetId: string): Promise<boolean> {
    const list = this.presetsByUser.get(userId) ?? [];
    const next = list.filter((p) => p.id !== presetId);
    if (next.length === list.length) return false;
    this.presetsByUser.set(userId, next);
    return true;
  }
}

let cachedStore: NoirLabStore | null = null;

export function getStore(): NoirLabStore {
  if (cachedStore) return cachedStore;

  const url = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'noirlab-photos';

  if (url && anonKey && serviceKey) {
    cachedStore = new SupabaseStore(url, anonKey, serviceKey, bucket);
  } else {
    cachedStore = new LocalDevStore();
  }

  return cachedStore;
}
