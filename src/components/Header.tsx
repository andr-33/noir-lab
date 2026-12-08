import type { AppView } from '../types';

interface HeaderProps {
  activeView: AppView;
  imageCount: number;
  onNavigate: (view: AppView) => void;
}

export function Header({ activeView, imageCount, onNavigate }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-[#FAFAFA]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('gallery')}
          className="cursor-pointer font-display text-lg font-semibold tracking-tight text-[#111111] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
        >
          Noir Lab
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Navegación principal" className="flex items-center gap-7">
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            aria-current={activeView === 'gallery' ? 'page' : undefined}
            className={`relative cursor-pointer py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
              activeView === 'gallery'
                ? 'text-[#111111]'
                : 'text-[#71717A] hover:text-[#111111]'
            }`}
          >
            <span>
              Galería
              {imageCount > 0 ? (
                <span className="ml-1.5 font-mono text-xs text-[#71717A] tabular-nums">
                  {imageCount}
                </span>
              ) : null}
            </span>
            {activeView === 'gallery' ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#111111]"
              />
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('studio')}
            aria-current={activeView === 'studio' ? 'page' : undefined}
            className={`relative cursor-pointer py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
              activeView === 'studio'
                ? 'text-[#111111]'
                : 'text-[#71717A] hover:text-[#111111]'
            }`}
          >
            <span>Studio</span>
            {activeView === 'studio' ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#111111]"
              />
            ) : null}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {activeView === 'gallery' ? (
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="cursor-pointer rounded-lg bg-[#111111] px-4 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#27272A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
            >
              Subir foto
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="cursor-pointer rounded-lg border border-[#D4D4D8] bg-white px-4 py-2 text-xs font-medium text-[#111111] transition-colors duration-150 hover:border-[#111111] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              Ver galería
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
