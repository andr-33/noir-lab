import { useCallback, useEffect, useRef, useState } from 'react';
import { GalleryView } from './components/GalleryView';
import { LightboxModal } from './components/LightboxModal';
import { Navbar } from './components/Navbar';
import { StudioView } from './components/StudioView';
import {
  clearGalleryImages,
  deleteGalleryImage,
  fetchGalleryImages,
} from './services/api';
import type { ActiveView, GalleryImage, StorageStats } from './types/photo';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('gallery');
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [storage, setStorage] = useState<StorageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxId, setLightboxId] = useState<string | null>(null);

  const studioFileInputRef = useRef<HTMLInputElement | null>(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGalleryImages();
      setImages(data.images);
      setStorage(data.storage);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo conectar con el servidor.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  const handleStartUpload = () => {
    if (activeView === 'studio') {
      studioFileInputRef.current?.click();
    } else {
      setActiveView('studio');
    }
  };

  const handleImageProcessed = (image: GalleryImage, nextStorage: StorageStats) => {
    setImages((prev) => [image, ...prev.filter((item) => item.id !== image.id)]);
    setStorage(nextStorage);
  };

  const handleDeleteImage = async (id: string) => {
    const res = await deleteGalleryImage(id);
    setImages((prev) => prev.filter((item) => item.id !== id));
    setStorage(res.storage);
  };

  const handleClearGallery = async () => {
    const res = await clearGalleryImages();
    setImages([]);
    setStorage(res.storage);
    setLightboxId(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111111]">
      <Navbar
        activeView={activeView}
        onNavigate={setActiveView}
        onStartUpload={handleStartUpload}
        imageCount={images.length}
      />

      <main className="flex-1">
        {activeView === 'gallery' ? (
          <GalleryView
            images={images}
            storage={storage}
            loading={loading}
            error={error}
            onOpenStudio={() => setActiveView('studio')}
            onOpenLightbox={setLightboxId}
            onDeleteImage={handleDeleteImage}
            onClearGallery={handleClearGallery}
            onRetry={() => void loadGallery()}
          />
        ) : (
          <StudioView
            onImageProcessed={handleImageProcessed}
            onGoToGallery={() => setActiveView('gallery')}
            fileInputRef={studioFileInputRef}
          />
        )}
      </main>

      <footer className="border-t border-zinc-200 mt-16">
        <div className="max-w-[1360px] mx-auto px-6 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
          <span>Noir Lab · Prototipo de revelado analógico B&amp;N</span>
          <span>Almacenamiento temporal en memoria del servidor</span>
        </div>
      </footer>

      <LightboxModal
        images={images}
        activeId={lightboxId}
        onClose={() => setLightboxId(null)}
        onSelect={setLightboxId}
        onDelete={handleDeleteImage}
      />
    </div>
  );
}
