import { useState } from 'react';
import {
  ArrowRight,
  Download,
  Expand,
  Grid2x2,
  Grid3x3,
  LayoutGrid,
  Trash2,
} from 'lucide-react';
import type { GalleryImage, StorageStats } from '../types/photo';
import { formatBytes, formatTime } from '../types/photo';

interface GalleryViewProps {
  images: GalleryImage[];
  storage: StorageStats | null;
  loading: boolean;
  error: string | null;
  onOpenStudio: () => void;
  onOpenLightbox: (id: string) => void;
  onDeleteImage: (id: string) => Promise<void>;
  onClearGallery: () => Promise<void>;
  onRetry: () => void;
}

type GridColumns = 2 | 3 | 4;

const PIPELINE_STEPS = [
  {
    index: '01',
    title: 'Orientación y sombras',
    detail: 'Corrige rotación EXIF y recupera detalle en zonas oscuras sin quemar luces altas.',
  },
  {
    index: '02',
    title: 'Mezcla B&N de piel',
    detail: 'Pondera los canales RGB (0.34 R · 0.46 G · 0.20 B) para retratos limpios y naturales.',
  },
  {
    index: '03',
    title: 'Curva de película y grano',
    detail: 'Aplica curva sigmoide con punto negro controlado y grano orgánico sobre medios tonos.',
  },
];

export function GalleryView({
  images,
  storage,
  loading,
  error,
  onOpenStudio,
  onOpenLightbox,
  onDeleteImage,
  onClearGallery,
  onRetry,
}: GalleryViewProps) {
  const [columns, setColumns] = useState<GridColumns>(3);
  const [clearing, setClearing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const gridClass =
    columns === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : columns === 4
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteImage(id);
    } finally {
      setDeletingId(null);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await onClearGallery();
    } finally {
      setClearing(false);
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-6 sm:px-8 py-12 sm:py-16">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-zinc-200">
        <div className="max-w-2xl">
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111]"
            style={{ textWrap: 'balance' }}
          >
            Galería de revelados
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-zinc-500">
            <span className="tabular-nums">
              {images.length === 1
                ? '1 fotografía en memoria'
                : `${images.length} fotografías en memoria`}
            </span>
            {storage && storage.count > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-xs tabular-nums">
                  {formatBytes(storage.usedBytes)} / {formatBytes(storage.maxBytes)} RAM
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Almacenamiento temporal de sesión</span>
          </div>
        </div>

        {images.length > 0 && (
          <div className="flex items-center gap-4 shrink-0">
            {/* Grid Density Segmented Control */}
            <div
              role="group"
              aria-label="Columnas de cuadrícula"
              className="hidden sm:inline-flex items-center gap-0.5 p-1 bg-zinc-100 rounded-md border border-zinc-200/80"
            >
              <button
                type="button"
                onClick={() => setColumns(2)}
                aria-label="2 columnas"
                aria-pressed={columns === 2}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  columns === 2
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-zinc-500 hover:text-[#111111]'
                }`}
              >
                <Grid2x2 className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => setColumns(3)}
                aria-label="3 columnas"
                aria-pressed={columns === 3}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  columns === 3
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-zinc-500 hover:text-[#111111]'
                }`}
              >
                <Grid3x3 className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => setColumns(4)}
                aria-label="4 columnas"
                aria-pressed={columns === 4}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  columns === 4
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-zinc-500 hover:text-[#111111]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleClear}
              disabled={clearing}
              className="text-xs font-medium text-zinc-500 hover:text-[#C81E1E] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {clearing ? 'Vaciando...' : 'Vaciar sesión'}
            </button>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="mt-8 p-4 bg-white border border-red-200 rounded-lg flex items-center justify-between gap-4"
        >
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 text-xs font-medium text-[#111111] border border-zinc-200 rounded hover:bg-zinc-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && images.length === 0 && (
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {[0, 1, 2].map((slot) => (
            <div key={slot} className="space-y-3 animate-pulse">
              <div className="aspect-[4/3] bg-zinc-200/70 rounded-lg" />
              <div className="h-4 w-2/5 bg-zinc-200/70 rounded" />
              <div className="h-3 w-1/3 bg-zinc-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && images.length === 0 && (
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-8 sm:p-12">
            <p className="text-xs font-medium text-zinc-400">Sesión lista</p>
            <h2
              className="mt-3 font-serif text-3xl sm:text-4xl font-medium text-[#111111] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Aún no hay fotografías reveladas en esta sesión.
            </h2>
            <p className="mt-4 text-sm sm:text-[15px] text-zinc-600 leading-relaxed max-w-xl">
              Sube una fotografía en Studio para procesarla en el servidor con el revelado analógico
              en blanco y negro. Cada imagen se valida, limpia sus metadatos EXIF y queda disponible
              de inmediato en esta galería temporal.
            </p>
            <div className="mt-8">
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E]"
              >
                <span>Abrir Studio</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 divide-y divide-zinc-200 border-t border-b border-zinc-200">
            {PIPELINE_STEPS.map((step) => (
              <div key={step.index} className="py-5 first:pt-5 last:pb-5">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-[#C81E1E] tabular-nums">
                    {step.index}.
                  </span>
                  <h3 className="text-sm font-semibold text-[#111111]">{step.title}</h3>
                </div>
                <p className="mt-1.5 pl-7 text-sm text-zinc-500 leading-relaxed">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Gallery Grid */}
      {images.length > 0 && (
        <div className={`mt-10 grid ${gridClass} gap-x-8 gap-y-11`}>
          {images.map((img) => {
            const isFailed = failedImages[img.id];
            return (
              <article key={img.id} className="group flex flex-col">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-zinc-950 border border-zinc-200/90">
                  {isFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-zinc-100 text-zinc-500">
                      <span className="font-serif text-lg text-zinc-700">{img.title}</span>
                      <span className="text-xs mt-1">Imagen no disponible</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(img.id)}
                      aria-label={`Inspeccionar ${img.title}`}
                      className="block w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C81E1E]"
                    >
                      <img
                        src={img.processedUrl}
                        alt={img.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [img.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                      />
                    </button>
                  )}

                  {/* Measured overlay scrim with quick actions on hover/focus */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200 flex items-end justify-end gap-2 p-3">
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(img.id)}
                      aria-label={`Ampliar ${img.title}`}
                      className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded bg-white/95 hover:bg-white text-[#111111] transition-colors cursor-pointer"
                    >
                      <Expand className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <a
                      href={`${img.processedUrl}?download=1`}
                      download={`noir-lab-${img.id.slice(0, 8)}.jpg`}
                      aria-label={`Descargar ${img.title}`}
                      className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded bg-white/95 hover:bg-white text-[#111111] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(img.id)}
                      disabled={deletingId === img.id}
                      aria-label={`Eliminar ${img.title}`}
                      className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded bg-white/95 hover:bg-red-50 text-zinc-700 hover:text-[#C81E1E] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                {/* Clean Unboxed Monograph Caption */}
                <div className="mt-3.5 flex items-baseline justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(img.id)}
                    className="font-serif text-xl font-medium text-[#111111] hover:text-[#C81E1E] transition-colors text-left truncate cursor-pointer"
                  >
                    {img.title}
                  </button>
                  <span className="text-xs text-zinc-400 font-mono tabular-nums shrink-0">
                    {formatTime(img.createdAt)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500 font-mono tabular-nums">
                  <span>
                    {img.width} × {img.height}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(img.sizeBytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Contraste {img.params.contraste.toFixed(2)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
