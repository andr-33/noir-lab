import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Image as ImageIcon,
  Trash2,
  X,
} from 'lucide-react';
import type { GalleryImage } from '../types/photo';
import { formatBytes, formatTime } from '../types/photo';
import { BeforeAfterSlider } from './BeforeAfterSlider';

interface LightboxModalProps {
  images: GalleryImage[];
  activeId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
}

export function LightboxModal({
  images,
  activeId,
  onClose,
  onSelect,
  onDelete,
}: LightboxModalProps) {
  const [compareMode, setCompareMode] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const activeIndex = activeId ? images.findIndex((img) => img.id === activeId) : -1;
  const activeImage = activeIndex >= 0 ? images[activeIndex] : null;

  useEffect(() => {
    if (!activeImage) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onSelect(images[activeIndex - 1].id);
      } else if (e.key === 'ArrowRight' && activeIndex < images.length - 1) {
        onSelect(images[activeIndex + 1].id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeImage, activeIndex, images, onClose, onSelect]);

  if (!activeImage) return null;

  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < images.length - 1;

  const handleDeleteClick = async () => {
    setDeleting(true);
    try {
      const nextTarget =
        images[activeIndex + 1]?.id ?? images[activeIndex - 1]?.id ?? null;
      await onDelete(activeImage.id);
      if (nextTarget) {
        onSelect(nextTarget);
      } else {
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vista detallada de ${activeImage.title}`}
      className="fixed inset-0 z-50 bg-[#09090B]/96 text-zinc-100 flex flex-col"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-zinc-800/80">
        <div className="min-w-0">
          <h2 className="font-serif text-xl sm:text-2xl font-medium text-white truncate">
            {activeImage.title}
          </h2>
          <p className="text-xs text-zinc-400 font-mono tabular-nums mt-0.5">
            {activeImage.width} × {activeImage.height} px · {formatBytes(activeImage.sizeBytes)} ·{' '}
            {formatTime(activeImage.createdAt)}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setCompareMode(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                !compareMode
                  ? 'bg-zinc-100 text-[#111111]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>B&amp;N</span>
            </button>
            <button
              type="button"
              onClick={() => setCompareMode(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                compareMode
                  ? 'bg-zinc-100 text-[#111111]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Comparar</span>
            </button>
          </div>

          <a
            href={`${activeImage.processedUrl}?download=1`}
            download={`noir-lab-${activeImage.id.slice(0, 8)}.jpg`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Descargar</span>
          </a>

          <button
            type="button"
            onClick={handleDeleteClick}
            disabled={deleting}
            aria-label="Eliminar fotografía"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-zinc-800 text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visor"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Center Stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center px-4 sm:px-14 py-6">
        {hasPrev && (
          <button
            type="button"
            onClick={() => onSelect(images[activeIndex - 1].id)}
            aria-label="Fotografía anterior"
            className="absolute left-3 sm:left-5 z-10 w-10 h-10 rounded-full bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
          </button>
        )}

        <div className="w-full h-full max-w-5xl flex items-center justify-center overflow-hidden rounded-lg">
          {compareMode ? (
            <BeforeAfterSlider
              beforeSrc={activeImage.originalUrl}
              afterSrc={activeImage.processedUrl}
              alt={activeImage.title}
              darkSurface
            />
          ) : (
            <img
              src={activeImage.processedUrl}
              alt={activeImage.title}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-full object-contain rounded-sm shadow-2xl"
            />
          )}
        </div>

        {hasNext && (
          <button
            type="button"
            onClick={() => onSelect(images[activeIndex + 1].id)}
            aria-label="Fotografía siguiente"
            className="absolute right-3 sm:right-5 z-10 w-10 h-10 rounded-full bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Bottom Technical Parameters Strip (clean unboxed text) */}
      <div className="px-6 py-3.5 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
          <span>Sombras {activeImage.params.lift.toFixed(2)}</span>
          <span aria-hidden="true">·</span>
          <span>Gamma {activeImage.params.gamma.toFixed(2)}</span>
          <span aria-hidden="true">·</span>
          <span>Contraste {activeImage.params.contraste.toFixed(2)}</span>
          <span aria-hidden="true">·</span>
          <span>Negro {activeImage.params.punto_negro.toFixed(3)}</span>
          <span aria-hidden="true">·</span>
          <span>Grano {activeImage.params.intensidad.toFixed(3)}</span>
        </div>
        <span className="font-mono tabular-nums text-zinc-500">
          {activeIndex + 1} / {images.length}
        </span>
      </div>
    </div>
  );
}
