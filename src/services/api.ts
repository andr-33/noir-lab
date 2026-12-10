import type {
  ActiveEvent,
  AuthUser,
  DashboardData,
  FeedbackItem,
  FilterParams,
  FilterPreset,
  GalleryImage,
  StaffProfile,
} from '../types/photo';

const VISITOR_STORAGE_KEY = 'noirlab_vid';

export function getOrCreateLocalVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `v-${Date.now()}`;
  }
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: string };
    if (payload?.error) return payload.error;
  } catch {
    // Ignore non-JSON error body
  }
  return fallback;
}

// ----------------------------------------------------------------------------
// Auth
// ----------------------------------------------------------------------------

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch('/api/auth/me', {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { user: AuthUser | null };
  return data.user ?? null;
}

export async function loginStaff(email: string, password: string): Promise<AuthUser> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo iniciar sesión.'));
  }
  const data = (await response.json()) as { user: AuthUser };
  return data.user;
}

export async function logoutStaff(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
  });
}

// ----------------------------------------------------------------------------
// Event Access Code
// ----------------------------------------------------------------------------

export interface EventStatusResponse {
  unlocked: boolean;
  invalidCode: boolean;
  eventName: string;
  accessCode?: string;
}

export async function fetchEventStatus(code?: string): Promise<EventStatusResponse> {
  const query = code ? `?code=${encodeURIComponent(code)}` : '';
  const response = await fetch(`/api/event/status${query}`, {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo verificar el evento.'));
  }
  return (await response.json()) as EventStatusResponse;
}

export async function verifyEventCode(code: string): Promise<{ unlocked: boolean; eventName: string }> {
  const response = await fetch('/api/event/verify', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Código de evento incorrecto.'));
  }
  return (await response.json()) as { unlocked: boolean; eventName: string };
}

// ----------------------------------------------------------------------------
// Gallery & Studio Images
// ----------------------------------------------------------------------------

export interface ImagesResponse {
  images: GalleryImage[];
  eventName: string;
  canCompare: boolean;
  canDelete: boolean;
}

export async function fetchGalleryImages(code?: string): Promise<ImagesResponse> {
  const query = code ? `?code=${encodeURIComponent(code)}` : '';
  const response = await fetch(`/api/images${query}`, {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    const err = new Error(
      await parseErrorMessage(response, 'No se pudo cargar la galería.'),
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }
  return (await response.json()) as ImagesResponse;
}

export async function uploadAndProcessImage(
  file: File,
  params: FilterParams,
): Promise<{ image: GalleryImage }> {
  const formData = new FormData();
  formData.append('image', file);
  formData.append('lift', String(params.lift));
  formData.append('gamma', String(params.gamma));
  formData.append('contraste', String(params.contraste));
  formData.append('punto_negro', String(params.punto_negro));
  formData.append('intensidad', String(params.intensidad));
  formData.append('tamano_grano', String(params.tamano_grano));
  formData.append('max_lado', String(params.max_lado));
  formData.append('calidad_jpeg', String(params.calidad_jpeg));
  formData.append('seed', String(params.seed));

  const response = await fetch('/api/images/upload', {
    method: 'POST',
    credentials: 'same-origin',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo procesar la imagen.'));
  }

  return (await response.json()) as { image: GalleryImage };
}

export async function deleteGalleryImage(id: string): Promise<{ deleted: string }> {
  const response = await fetch(`/api/images/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo eliminar la imagen.'));
  }
  return (await response.json()) as { deleted: string };
}

export async function trackPhotoDownload(id: string): Promise<void> {
  try {
    await fetch(`/api/images/${encodeURIComponent(id)}/download`, {
      method: 'POST',
      credentials: 'same-origin',
    });
  } catch {
    // Non-blocking analytics call
  }
}

export async function trackGalleryView(): Promise<void> {
  try {
    const visitorId = getOrCreateLocalVisitorId();
    await fetch('/api/analytics/view', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-Visitor-Id': visitorId,
      },
    });
  } catch {
    // Non-blocking analytics call
  }
}

// ----------------------------------------------------------------------------
// Guest Post-Download Feedback
// ----------------------------------------------------------------------------

export async function submitFeedback(input: {
  photoId?: string | null;
  rating: number;
  comment?: string;
}): Promise<FeedbackItem> {
  const visitorId = getOrCreateLocalVisitorId();
  const response = await fetch('/api/feedback', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Visitor-Id': visitorId,
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo enviar tu opinión.'));
  }
  const data = (await response.json()) as { feedback: FeedbackItem };
  return data.feedback;
}

// ----------------------------------------------------------------------------
// Studio Custom Presets (max 3)
// ----------------------------------------------------------------------------

export async function fetchCustomPresets(): Promise<{
  presets: FilterPreset[];
  maxCustomPresets: number;
}> {
  const response = await fetch('/api/presets', {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudieron cargar los presets.'));
  }
  const data = (await response.json()) as {
    presets: Array<{ id: string; label: string; params: FilterParams }>;
    maxCustomPresets: number;
  };
  return {
    presets: data.presets.map((p) => ({ ...p, isCustom: true })),
    maxCustomPresets: data.maxCustomPresets,
  };
}

export async function createCustomPreset(
  label: string,
  params: FilterParams,
): Promise<FilterPreset> {
  const response = await fetch('/api/presets', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ label, params }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo guardar el preset.'));
  }
  const data = (await response.json()) as {
    preset: { id: string; label: string; params: FilterParams };
  };
  return { ...data.preset, isCustom: true };
}

export async function deleteCustomPreset(id: string): Promise<void> {
  const response = await fetch(`/api/presets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo eliminar el preset.'));
  }
}

// ----------------------------------------------------------------------------
// Admin Dashboard
// ----------------------------------------------------------------------------

export async function fetchDashboardData(): Promise<DashboardData> {
  const response = await fetch('/api/admin/dashboard', {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo cargar el panel.'));
  }
  return (await response.json()) as DashboardData;
}

export async function createPhotographerAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<StaffProfile> {
  const response = await fetch('/api/admin/photographers', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo crear el fotógrafo.'));
  }
  const data = (await response.json()) as { photographer: StaffProfile };
  return data.photographer;
}

export async function updateActiveEvent(input: {
  name?: string;
  accessCode?: string;
}): Promise<ActiveEvent> {
  const response = await fetch('/api/admin/event', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo actualizar el evento.'));
  }
  const data = (await response.json()) as { activeEvent: ActiveEvent };
  return data.activeEvent;
}
