import type { FilterParams, GalleryImage, StorageStats } from '../types/photo';

interface ImagesResponse {
  images: GalleryImage[];
  storage: StorageStats;
}

interface UploadResponse {
  image: GalleryImage;
  storage: StorageStats;
}

interface DeleteResponse {
  deleted?: string;
  cleared?: number;
  storage: StorageStats;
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

export async function fetchGalleryImages(): Promise<ImagesResponse> {
  const response = await fetch('/api/images', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo cargar la galería.'));
  }
  return (await response.json()) as ImagesResponse;
}

export async function uploadAndProcessImage(
  file: File,
  params: FilterParams,
  title?: string,
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('image', file);
  if (title && title.trim()) {
    formData.append('title', title.trim());
  }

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
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo procesar la imagen.'));
  }

  return (await response.json()) as UploadResponse;
}

export async function deleteGalleryImage(id: string): Promise<DeleteResponse> {
  const response = await fetch(`/api/images/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo eliminar la imagen.'));
  }
  return (await response.json()) as DeleteResponse;
}

export async function clearGalleryImages(): Promise<DeleteResponse> {
  const response = await fetch('/api/images', {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo vaciar la galería.'));
  }
  return (await response.json()) as DeleteResponse;
}
