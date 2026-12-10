import { LogOut } from 'lucide-react';
import type { ActiveView, AuthUser } from '../types/photo';

interface NavbarProps {
  activeView: ActiveView;
  user: AuthUser | null;
  imageCount: number;
  onNavigate: (view: ActiveView) => void;
  onOpenLogin: () => void;
  onLogout: () => void;
}

export function Navbar({
  activeView,
  user,
  imageCount,
  onNavigate,
  onOpenLogin,
  onLogout,
}: NavbarProps) {
  const isStaff = Boolean(user);
  const isAdmin = user?.role === 'admin';

  return (
    <header className="sticky top-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-lg font-semibold tracking-tight text-[#111111] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C81E1E]"
        >
          Noir Lab
        </button>

        {/* Primary Navigation */}
        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-4 sm:gap-8 text-sm font-medium overflow-x-auto"
        >
          <NavButton
            active={activeView === 'home'}
            onClick={() => onNavigate('home')}
            label="Inicio"
          />
          <NavButton
            active={activeView === 'gallery'}
            onClick={() => onNavigate('gallery')}
            label="Galería"
            badge={imageCount > 0 ? String(imageCount) : undefined}
          />
          {isStaff && (
            <NavButton
              active={activeView === 'studio'}
              onClick={() => onNavigate('studio')}
              label="Studio"
            />
          )}
          {isAdmin && (
            <NavButton
              active={activeView === 'dashboard'}
              onClick={() => onNavigate('dashboard')}
              label="Dashboard"
            />
          )}
        </nav>

        {/* Right Auth Action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <>
              <div className="hidden md:flex items-center gap-2 text-xs text-zinc-500">
                <span className="font-medium text-[#111111] max-w-[140px] truncate">
                  {user.name}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-zinc-100 border border-zinc-200 font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                  {user.role === 'admin' ? 'Admin' : 'Foto'}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Cerrar sesión"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-[#111111] border border-zinc-200 hover:border-zinc-300 bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-4 py-2 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 active:scale-[0.99] rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E]"
            >
              Ingresar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function NavButton({
  active,
  onClick,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E] ${
        active ? 'text-[#111111]' : 'text-zinc-500 hover:text-[#111111]'
      }`}
    >
      <span>
        {label}
        {badge && (
          <span className="ml-1.5 font-mono text-xs text-zinc-400 tabular-nums">
            {badge}
          </span>
        )}
      </span>
      {active && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111111]"
        />
      )}
    </button>
  );
}
