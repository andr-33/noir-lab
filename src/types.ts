export interface FilterParams {
  lift: number;
  gamma: number;
  contraste: number;
  punto_negro: number;
  intensidad: number;
  tamano_grano: number;
  max_lado: number;
  calidad_jpeg: number;
  seed: number;
}

export interface GalleryImage {
  id: string;
  title: string;
  width: number;
  height: number;
  sizeBytes: number;
  processingMs?: number;
  createdAt: string;
  params: FilterParams;
  processedUrl: string;
  originalUrl: string;
}

export interface StorageStats {
  count: number;
  maxItems: number;
  usedBytes: number;
  maxBytes: number;
}

export interface FilterPreset {
  id: string;
  label: string;
  description: string;
  params: FilterParams;
}

export const DEFAULT_FILTER_PARAMS: FilterParams = {
  lift: 0.09,
  gamma: 0.9,
  contraste: 1.22,
  punto_negro: 0.045,
  intensidad: 0.032,
  tamano_grano: 1.15,
  max_lado: 2048,
  calidad_jpeg: 90,
  seed: 42,
};

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'club',
    label: 'Club / Noche',
    description: 'Receta base del script: recuperación de sombras y contraste de película.',
    params: { ...DEFAULT_FILTER_PARAMS },
  },
  {
    id: 'retrato',
    label: 'Retrato Piel',
    description: 'Medios tonos más suaves y grano sutil para retratos cercanos.',
    params: {
      lift: 0.06,
      gamma: 0.95,
      contraste: 1.08,
      punto_negro: 0.025,
      intensidad: 0.02,
      tamano_grano: 0.9,
      max_lado: 2048,
      calidad_jpeg: 90,
      seed: 42,
    },
  },
  {
    id: 'pelicula400',
    label: 'Película 400',
    description: 'Curva S marcada, negros profundos y grano orgánico más presente.',
    params: {
      lift: 0.11,
      gamma: 0.86,
      contraste: 1.42,
      punto_negro: 0.065,
      intensidad: 0.048,
      tamano_grano: 1.35,
      max_lado: 2048,
      calidad_jpeg: 90,
      seed: 42,
    },
  },
];

export type AppView = 'gallery' | 'studio';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatRelativeTime(isoDate: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'Hace un momento';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  return new Date(isoDate).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}
