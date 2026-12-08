import type { ActiveView } from '../types/photo';

interface NavbarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onStartUpload: () => void;
  imageCount: number;
}

export function Navbar({
  activeView,
  onNavigate,
  onStartUpload,
  imageCount,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('gallery')}
          className="text-lg font-semibold tracking-tight text-[#111111] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C81E1E]"
        >
          Noir Lab
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-8 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            aria-current={activeView === 'gallery' ? 'page' : undefined}
            className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E] ${
              activeView === 'gallery'
                ? 'text-[#111111]'
                : 'text-zinc-500 hover:text-[#111111]'
            }`}
          >
            <span>
              Galería
              {imageCount > 0 && (
                <span className="ml-1.5 font-mono text-xs text-zinc-400 tabular-nums">
                  {imageCount}
                </span>
              )}
            </span>
            {activeView === 'gallery' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111111]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('studio')}
            aria-current={activeView === 'studio' ? 'page' : undefined}
            className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E] ${
              activeView === 'studio'
                ? 'text-[#111111]'
                : 'text-zinc-500 hover:text-[#111111]'
            }`}
          >
            <span>Studio</span>
            {activeView === 'studio' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111111]"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onStartUpload}
            className="px-4 py-2 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 active:scale-[0.99] rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E]"
          >
            Cargar imagen
          </button>
        </div>
      </div>
    </header>
  );
}
