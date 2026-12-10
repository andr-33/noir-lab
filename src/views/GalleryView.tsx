import { useState } from 'react';
import {
  ArrowRight,
  Columns2,
  Download,
  Expand,
  Grid2x2,
  Grid3x3,
  Image as ImageIcon,
  LayoutGrid,
  Trash2,
} from 'lucide-react';
import type { GalleryImage } from '../types/photo';
import { formatBytes, formatTime } from '../types/photo';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';

interface GalleryViewProps {
  eventName: string;
  images: GalleryImage[];
  loading: boolean;
  error: string | null;
  canCompare: boolean;
  canDelete: boolean;
  onOpenStudio: () => void;
  onOpenLightbox: (id: string, startCompare?: boolean) => void;
  onDeleteImage: (id: string) => Promise<void>;
  onDownloadPhoto: (id: string) => void;
  onRetry: () => void;
}

type GridColumns = 2 | 3 | 4;

export function GalleryView({
  eventName,
  images,
  loading,
  error,
  canCompare,
  canDelete,
  onOpenStudio,
  onOpenLightbox,
  onDeleteImage,
  onDownloadPhoto,
  onRetry,
}: GalleryViewProps) {
  const [columns, setColumns] = useState<GridColumns>(3);
  const [galleryMode, setGalleryMode] = useState<'bw' | 'compare'>('bw');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const effectiveCompare = canCompare && galleryMode === 'compare';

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

  return (
    <section className="max-w-[1360px] mx-auto px-6 sm:px-8 py-10 sm:py-14">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-zinc-200">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#C81E1E]">
            {eventName || 'Evento activo'}
          </p>
          <h1
            className="mt-1.5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111]"
            style={{ textWrap: 'balance' }}
          >
            Galería del evento
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-zinc-500">
            <span className="tabular-nums">
              {images.length === 1
                ? '1 fotografía disponible'
                : `${images.length} fotografías disponibles`}
            </span>
            <span aria-hidden="true">·</span>
            <span>Revelado analógico B&amp;N</span>
          </div>
        </div>

        {images.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Top Bar Mode Toggle: Guests see B&W only; Photographers/Admin keep B&N / Comparar */}
            {canCompare && (
              <div
                role="group"
                aria-label="Modo de visualización"
                className="inline-flex items-center gap-0.5 p-1 bg-zinc-100 rounded-md border border-zinc-200/80"
              >
                <button
                  type="button"
                  onClick={() => setGalleryMode('bw')}
                  aria-pressed={!effectiveCompare}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    !effectiveCompare
                      ? 'bg-white text-[#111111] shadow-xs'
                      : 'text-zinc-500 hover:text-[#111111]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>B&amp;N</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryMode('compare')}
                  aria-pressed={effectiveCompare}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    effectiveCompare
                      ? 'bg-white text-[#111111] shadow-xs'
                      : 'text-zinc-500 hover:text-[#111111]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Comparar</span>
                </button>
              </div>
            )}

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
              <div className="h-3 w-1/3 bg-zinc-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && images.length === 0 && (
        <div className="mt-12 bg-white border border-zinc-200 rounded-xl p-8 sm:p-12 max-w-2xl">
          <p className="text-xs font-medium text-zinc-400">Galería lista</p>
          <h2
            className="mt-3 font-serif text-3xl sm:text-4xl font-medium text-[#111111] leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Aún no hay fotografías publicadas en este evento.
          </h2>
          <p className="mt-4 text-sm sm:text-[15px] text-zinc-600 leading-relaxed">
            {canDelete
              ? 'Sube fotografías desde Studio para revelarlas en blanco y negro y publicarlas al instante para los invitados.'
              : 'Las fotografías reveladas del evento aparecerán aquí en minutos. Vuelve a recargar en un momento.'}
          </p>
          {canDelete && (
            <div className="mt-7">
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Abrir Studio</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Gallery Grid (No photo titles/names) */}
      {images.length > 0 && (
        <div className={`mt-10 grid ${gridClass} gap-x-7 gap-y-9`}>
          {images.map((img) => {
            const isFailed = failedImages[img.id];
            const downloadHref = `/api/images/${encodeURIComponent(img.id)}/processed?download=1`;
            return (
              <article key={img.id} className="group flex flex-col">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-zinc-950 border border-zinc-200/90">
                  {isFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-zinc-100 text-zinc-500">
                      <span className="text-xs">Imagen no disponible</span>
                    </div>
                  ) : effectiveCompare && img.originalUrl ? (
                    <BeforeAfterSlider
                      beforeSrc={img.originalUrl}
                      afterSrc={img.processedUrl}
                      alt="Comparación B&N y original"
                      darkSurface
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(img.id, effectiveCompare)}
                      aria-label="Inspeccionar fotografía"
                      className="block w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C81E1E]"
                    >
                      <img
                        src={img.processedUrl}
                        alt="Fotografía revelada en blanco y negro"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [img.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                      />
                    </button>
                  )}

                  {/* Quick actions overlay */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity duration-200 flex items-end justify-end gap-2 p-3">
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(img.id, effectiveCompare)}
                      aria-label="Ampliar fotografía"
                      className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded bg-white/95 hover:bg-white text-[#111111] transition-colors cursor-pointer"
                    >
                      <Expand className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <a
                      href={downloadHref}
                      download={`noirlab-${img.id.slice(0, 8)}.jpg`}
                      onClick={() => onDownloadPhoto(img.id)}
                      aria-label="Descargar fotografía"
                      className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded bg-white/95 hover:bg-white text-[#111111] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </a>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(img.id)}
                        disabled={deletingId === img.id}
                        aria-label="Eliminar fotografía"
                        className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded bg-white/95 hover:bg-red-50 text-zinc-700 hover:text-[#C81E1E] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Minimal technical metadata line (no title) */}
                <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-zinc-400 font-mono tabular-nums">
                  <span>
                    {img.width} × {img.height} · {formatBytes(img.sizeBytes)}
                  </span>
                  <span>{formatTime(img.createdAt)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
