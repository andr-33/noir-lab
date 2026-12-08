import { useCallback, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  alt: string;
  darkSurface?: boolean;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  alt,
  darkSurface = false,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [failed, setFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((prev) => Math.max(0, prev - 5));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((prev) => Math.min(100, prev + 5));
    }
  };

  if (failed) {
    return (
      <div
        className={`w-full h-full min-h-[320px] flex items-center justify-center rounded-lg border ${
          darkSurface
            ? 'bg-zinc-900 border-zinc-800 text-zinc-400'
            : 'bg-zinc-100 border-zinc-200 text-zinc-500'
        }`}
      >
        <span className="text-sm">Vista previa no disponible</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label="Comparar fotografía original y revelada en blanco y negro"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(position)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative w-full h-full select-none overflow-hidden touch-none cursor-ew-resize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E] ${
        darkSurface ? 'bg-[#09090B]' : 'bg-zinc-950'
      }`}
    >
      {/* After: Processed B&W film photograph (full background layer) */}
      <img
        src={afterSrc}
        alt={`${alt} — Blanco y negro`}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setFailed(true)}
        className="w-full h-full object-contain block pointer-events-none"
      />

      {/* Before: EXIF-stripped original color photograph clipped to left side */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={`${alt} — Original`}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setFailed(true)}
          className="w-full h-full object-contain block"
        />
      </div>

      {/* Measured contrast scrim for bottom labels */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end justify-between px-4 pb-3 text-xs font-medium text-white/90 tracking-wide"
      >
        <span>Original</span>
        <span>Revelado B&amp;N</span>
      </div>

      {/* Vertical divider line and handle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.45)]"
        style={{ left: `${position}%`, transform: 'translateX(-50%)' }}
      >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-[#111111] shadow-md flex items-center justify-center border border-zinc-200">
          <MoveHorizontal className="w-4 h-4" strokeWidth={1.75} />
        </div>
      </div>
    </div>
  );
}
