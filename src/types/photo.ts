export type ActiveView = 'home' | 'gallery' | 'studio' | 'dashboard';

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

export const DEFAULT_FILTER_PARAMS: FilterParams = {
  lift: 0.09,
  gamma: 0.9,
  contraste: 1.22,
  punto_negro: 0.045,
  intensidad: 0.032,
  tamano_grano: 1.15,
  max_lado: 1600,
  calidad_jpeg: 84,
  seed: 42,
};

export interface FilterPreset {
  id: string;
  label: string;
  params: FilterParams;
  isCustom?: boolean;
}

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'club',
    label: 'Club / Base',
    params: { ...DEFAULT_FILTER_PARAMS },
  },
  {
    id: 'portrait',
    label: 'Retrato Suave',
    params: {
      ...DEFAULT_FILTER_PARAMS,
      lift: 0.12,
      gamma: 0.94,
      contraste: 1.06,
      punto_negro: 0.025,
      intensidad: 0.022,
      tamano_grano: 0.95,
    },
  },
  {
    id: 'high-contrast',
    label: 'Alto Contraste',
    params: {
      ...DEFAULT_FILTER_PARAMS,
      lift: 0.05,
      gamma: 0.86,
      contraste: 1.48,
      punto_negro: 0.075,
      intensidad: 0.045,
      tamano_grano: 1.35,
    },
  },
];

export interface GalleryImage {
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

export interface DashboardMetrics {
  uploadedPhotos: number;
  totalDownloads: number;
  totalViews: number;
  uniqueViews: number;
}

export interface DashboardData {
  metrics: DashboardMetrics;
  feedback: FeedbackItem[];
  photographers: StaffProfile[];
  activeEvent: ActiveEvent;
  storageMode: 'supabase' | 'local';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}
