import { useCallback, useEffect, useRef, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { EventCodeModal } from './components/EventCodeModal';
import { FeedbackModal } from './components/FeedbackModal';
import { GalleryView } from './components/GalleryView';
import { HomeView } from './components/HomeView';
import { LightboxModal } from './components/LightboxModal';
import { LoginModal } from './components/LoginModal';
import { Navbar } from './components/Navbar';
import { PrivacyModal } from './components/PrivacyModal';
import { StudioView } from './components/StudioView';
import {
  deleteGalleryImage,
  fetchCurrentUser,
  fetchEventStatus,
  fetchGalleryImages,
  logoutStaff,
  trackGalleryView,
} from './services/api';
import type { ActiveView, AuthUser, GalleryImage } from './types/photo';

function parseRouteFromLocation(): {
  view: ActiveView;
  codeParam: string | undefined;
  openPrivacy: boolean;
} {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const codeParam = params.get('code')?.trim() || undefined;

  if (path === '/gallery') return { view: 'gallery', codeParam, openPrivacy: false };
  if (path === '/studio') return { view: 'studio', codeParam, openPrivacy: false };
  if (path === '/dashboard') return { view: 'dashboard', codeParam, openPrivacy: false };
  if (path === '/privacy') return { view: 'home', codeParam, openPrivacy: true };
  return { view: 'home', codeParam, openPrivacy: false };
}

function viewToPath(view: ActiveView): string {
  if (view === 'gallery') return '/gallery';
  if (view === 'studio') return '/studio';
  if (view === 'dashboard') return '/dashboard';
  return '/';
}

export default function App() {
  const initialRoute = parseRouteFromLocation();

  const [activeView, setActiveView] = useState<ActiveView>(initialRoute.view);
  const [urlCode, setUrlCode] = useState<string | undefined>(initialRoute.codeParam);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [eventUnlocked, setEventUnlocked] = useState(false);
  const [eventName, setEventName] = useState('NoirLab Live');
  const [codeError, setCodeError] = useState<string | null>(null);

  const [images, setImages] = useState<GalleryImage[]>([]);
  const [canCompare, setCanCompare] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [lightboxCompare, setLightboxCompare] = useState(false);

  const [loginOpen, setLoginOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(initialRoute.openPrivacy);
  const [feedbackPhotoId, setFeedbackPhotoId] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const studioFileInputRef = useRef<HTMLInputElement | null>(null);
  const viewTrackedRef = useRef(false);

  const navigate = useCallback((nextView: ActiveView, keepSearch = false) => {
    setActiveView(nextView);
    const nextPath = viewToPath(nextView);
    const search = keepSearch ? window.location.search : '';
    if (window.location.pathname !== nextPath || (!keepSearch && window.location.search)) {
      window.history.pushState({}, '', `${nextPath}${search}`);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation();
      setActiveView(parsed.view);
      setUrlCode(parsed.codeParam);
      if (parsed.openPrivacy) setPrivacyOpen(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load current staff session once on boot
  useEffect(() => {
    let active = true;
    void fetchCurrentUser()
      .then((u) => {
        if (!active) return;
        setUser(u);
        if (u) setEventUnlocked(true);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load gallery images
  const loadGallery = useCallback(async (codeOverride?: string) => {
    setGalleryLoading(true);
    setGalleryError(null);
    try {
      const res = await fetchGalleryImages(codeOverride);
      setImages(res.images);
      setEventName(res.eventName);
      setCanCompare(res.canCompare);
      setCanDelete(res.canDelete);
      setEventUnlocked(true);
    } catch (err) {
      const status = (err as Error & { status?: number }).status;
      if (status === 403) {
        setEventUnlocked(false);
      } else {
        setGalleryError(
          err instanceof Error ? err.message : 'No se pudo cargar la galería.',
        );
      }
    } finally {
      setGalleryLoading(false);
    }
  }, []);

  // Check event status whenever entering Gallery (including QR ?code=XXXX)
  useEffect(() => {
    if (!authReady) return;
    if (activeView !== 'gallery') return;

    let cancelled = false;
    void (async () => {
      try {
        const status = await fetchEventStatus(urlCode);
        if (cancelled) return;
        setEventName(status.eventName);
        if (status.unlocked) {
          setEventUnlocked(true);
          setCodeError(null);
          await loadGallery(urlCode);
          if (!viewTrackedRef.current) {
            viewTrackedRef.current = true;
            void trackGalleryView();
          }
        } else {
          setEventUnlocked(false);
          setCodeError(
            status.invalidCode
              ? 'El código del enlace QR es incorrecto. Ingresa el código del evento.'
              : null,
          );
        }
      } catch {
        if (!cancelled) {
          setGalleryError('No se pudo conectar con el servidor.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeView, authReady, urlCode, user, loadGallery]);

  // Enforce role access on protected views
  useEffect(() => {
    if (!authReady) return;
    if (activeView === 'studio' && !user) {
      setLoginOpen(true);
      navigate('home');
    } else if (activeView === 'dashboard' && user?.role !== 'admin') {
      navigate(user ? 'gallery' : 'home');
    }
  }, [activeView, authReady, user, navigate]);

  const handleLoginSuccess = (loggedUser: AuthUser) => {
    setUser(loggedUser);
    setEventUnlocked(true);
    setLoginOpen(false);
    if (loggedUser.role === 'admin') {
      navigate('dashboard');
    } else {
      navigate('studio');
    }
  };

  const handleLogout = async () => {
    await logoutStaff();
    setUser(null);
    setCanCompare(false);
    setCanDelete(false);
    if (activeView === 'studio' || activeView === 'dashboard') {
      navigate('home');
    } else if (activeView === 'gallery') {
      void loadGallery();
    }
  };

  const handleEventUnlocked = (unlockedEventName: string, code: string) => {
    setEventName(unlockedEventName);
    setEventUnlocked(true);
    setCodeError(null);
    setUrlCode(code);
    void loadGallery(code);
    if (!viewTrackedRef.current) {
      viewTrackedRef.current = true;
      void trackGalleryView();
    }
  };

  const handleImageProcessed = (image: GalleryImage) => {
    setImages((prev) => [image, ...prev.filter((item) => item.id !== image.id)]);
  };

  const handleDeleteImage = async (id: string) => {
    await deleteGalleryImage(id);
    setImages((prev) => prev.filter((item) => item.id !== id));
  };

  const handleDownloadPhoto = (id: string) => {
    // Show optional feedback modal after guest download
    if (!user) {
      setFeedbackPhotoId(id);
      window.setTimeout(() => {
        setFeedbackOpen(true);
      }, 650);
    }
  };

  const showCodeModal = authReady && activeView === 'gallery' && !eventUnlocked && !user;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111111]">
      <Navbar
        activeView={activeView}
        user={user}
        imageCount={eventUnlocked ? images.length : 0}
        onNavigate={(view) => navigate(view)}
        onOpenLogin={() => setLoginOpen(true)}
        onLogout={() => void handleLogout()}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            user={user}
            onOpenGallery={() => navigate('gallery')}
            onOpenStudio={() => navigate('studio')}
            onOpenDashboard={() => navigate('dashboard')}
            onOpenLogin={() => setLoginOpen(true)}
            onOpenPrivacy={() => setPrivacyOpen(true)}
          />
        )}

        {activeView === 'gallery' && eventUnlocked && (
          <GalleryView
            eventName={eventName}
            images={images}
            loading={galleryLoading}
            error={galleryError}
            canCompare={canCompare}
            canDelete={canDelete}
            onOpenStudio={() => navigate('studio')}
            onOpenLightbox={(id, startCompare) => {
              setLightboxCompare(Boolean(startCompare));
              setLightboxId(id);
            }}
            onDeleteImage={handleDeleteImage}
            onDownloadPhoto={handleDownloadPhoto}
            onRetry={() => void loadGallery(urlCode)}
          />
        )}

        {activeView === 'studio' && user && (
          <StudioView
            onImageProcessed={handleImageProcessed}
            onGoToGallery={() => navigate('gallery')}
            fileInputRef={studioFileInputRef}
          />
        )}

        {activeView === 'dashboard' && user?.role === 'admin' && <DashboardView />}
      </main>

      <footer className="border-t border-zinc-200 mt-16">
        <div className="max-w-[1360px] mx-auto px-6 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
          <span>Noir Lab · Fotografía analógica B&amp;N para eventos</span>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="hover:text-[#111111] underline underline-offset-4 transition-colors cursor-pointer"
          >
            Aviso de Privacidad y Cookies
          </button>
        </div>
      </footer>

      <EventCodeModal
        open={showCodeModal}
        initialError={codeError}
        onUnlocked={handleEventUnlocked}
        onBackHome={() => navigate('home')}
      />

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      <FeedbackModal
        open={feedbackOpen}
        photoId={feedbackPhotoId}
        onClose={() => setFeedbackOpen(false)}
      />

      <LightboxModal
        images={images}
        activeId={lightboxId}
        initialCompare={lightboxCompare}
        canCompare={canCompare}
        canDelete={canDelete}
        onClose={() => setLightboxId(null)}
        onSelect={setLightboxId}
        onDelete={handleDeleteImage}
        onDownload={handleDownloadPhoto}
      />
    </div>
  );
}
