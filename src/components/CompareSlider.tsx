import { useCallback, useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface CompareSliderProps {
  beforeUrl: string;
  afterUrl: string;
  title: string;
  aspectRatio?: number;
}

export function CompareSlider({ beforeUrl, afterUrl, title, aspectRatio }: CompareSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [hasError, setHasError] = useState(false);

  const updatePosition = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(2, Math.min(98, pct)));
  }, []);

  if (hasError) {
    return (
      <div className="flex min-h-[320px] w-full items-center justify-center rounded-lg bg-[#141416] p-8 text-center text-sm text-[#A1A1AA]">
        No se pudo cargar la vista previa de {title}.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        updatePosition(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!dragging) return;
        updatePosition(e.clientX);
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      className="relative flex w-full select-none items-center justify-center overflow-hidden rounded-lg bg-[#0A0A0A] touch-none cursor-ew-resize"
      style={aspectRatio ? { aspectRatio: `${aspectRatio}` } : undefined}
    >
      {/* Processed B&W image (full base layer) */}
      <img
        src={afterUrl}
        alt={`${title} — revelado en blanco y negro`}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setHasError(true)}
        className="block max-h-[68vh] w-full object-contain"
      />

      {/* Original color image clipped cleanly from the right */}
      <img
        src={beforeUrl}
        alt={`${title} — original sin filtro`}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setHasError(true)}
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
      />

      {/* Hairline divider + tactile handle */}
      <div
        aria-hidden="true"
        style={{ left: `${position}%` }}
        className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.65)]"
      >
        <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-[#111111]/85 text-white backdrop-blur-xs">
          <MoveHorizontal className="h-4 w-4" strokeWidth={1.75} />
        </div>
      </div>

      {/* Measured contrast scrim corner labels */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 py-3 text-xs font-medium text-white/95">
        <span>Original</span>
        <span>Revelado B&amp;N</span>
      </div>

      {/* Accessible keyboard slider */}
      <input
        type="range"
        min={2}
        max={98}
        value={Math.round(position)}
        aria-label="Comparar original y resultado en blanco y negro"
        onChange={(e) => setPosition(Number(e.target.value))}
        className="sr-only"
      />
    </div>
  );
}
