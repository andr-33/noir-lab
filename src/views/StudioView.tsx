import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Columns2,
  Download,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  createCustomPreset,
  deleteCustomPreset,
  fetchCustomPresets,
  uploadAndProcessImage,
} from '../services/api';
import {
  DEFAULT_FILTER_PARAMS,
  FILTER_PRESETS,
  formatBytes,
} from '../types/photo';
import type { FilterParams, FilterPreset, GalleryImage } from '../types/photo';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';

interface StudioViewProps {
  onImageProcessed: (image: GalleryImage) => void;
  onGoToGallery: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_CLIENT_BYTES = 15 * 1024 * 1024;
const MAX_SIDE_OPTIONS = [1024, 1600, 2048];
const MAX_CUSTOM_PRESETS = 3;

export function StudioView({
  onImageProcessed,
  onGoToGallery,
  fileInputRef,
}: StudioViewProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [params, setParams] = useState<FilterParams>({ ...DEFAULT_FILTER_PARAMS });
  const [activePreset, setActivePreset] = useState<string>('club');
  const [customPresets, setCustomPresets] = useState<FilterPreset[]>([]);
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetError, setPresetError] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<GalleryImage | null>(null);
  const [viewMode, setViewMode] = useState<'compare' | 'bw'>('compare');
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void fetchCustomPresets()
      .then((res) => {
        if (mounted) setCustomPresets(res.presets);
      })
      .catch(() => {
        // Ignore initial preset fetch error
      });
    return () => {
      mounted = false;
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const handleFileSelection = (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!ACCEPTED_TYPES.has(file.type)) {
      setError('Formato no admitido. Selecciona una imagen JPEG, PNG o WebP.');
      return;
    }

    if (file.size > MAX_CLIENT_BYTES) {
      setError('El archivo supera el límite de 15 MB por imagen.');
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setSelectedFile(file);
    setPreviewUrl(nextUrl);
    setProcessedImage(null);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFileSelection(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelection(e.dataTransfer.files?.[0]);
  };

  const updateParam = <K extends keyof FilterParams>(key: K, value: FilterParams[K]) => {
    setActivePreset('custom');
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (preset: FilterPreset) => {
    setActivePreset(preset.id);
    setParams({ ...preset.params });
  };

  const handleResetParams = () => {
    setActivePreset('club');
    setParams({ ...DEFAULT_FILTER_PARAMS });
  };

  const handleResetWorkspace = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setProcessedImage(null);
    setError(null);
  };

  const handleSaveCustomPreset = async () => {
    const clean = newPresetName.trim();
    if (!clean) {
      setPresetError('Escribe un nombre para el preset.');
      return;
    }
    setSavingPreset(true);
    setPresetError(null);
    try {
      const created = await createCustomPreset(clean, params);
      setCustomPresets((prev) => [...prev, created]);
      setActivePreset(created.id);
      setNewPresetName('');
      setShowPresetForm(false);
    } catch (err) {
      setPresetError(
        err instanceof Error ? err.message : 'No se pudo guardar el preset.',
      );
    } finally {
      setSavingPreset(false);
    }
  };

  const handleDeleteCustomPreset = async (id: string) => {
    setPresetError(null);
    try {
      await deleteCustomPreset(id);
      setCustomPresets((prev) => prev.filter((p) => p.id !== id));
      if (activePreset === id) {
        setActivePreset('custom');
      }
    } catch (err) {
      setPresetError(
        err instanceof Error ? err.message : 'No se pudo eliminar el preset.',
      );
    }
  };

  const handleProcess = async () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setError(null);
    try {
      const result = await uploadAndProcessImage(selectedFile, params);
      setProcessedImage(result.image);
      setViewMode('compare');
      onImageProcessed(result.image);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Ocurrió un error al revelar la fotografía.';
      setError(message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-6 sm:px-8 py-10 sm:py-14">
      {/* Studio Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-zinc-200">
        <div className="max-w-2xl">
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111]"
            style={{ textWrap: 'balance' }}
          >
            Studio de revelado
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            Revela y publica fotografías del evento activo en blanco y negro optimizadas para
            descarga móvil.
          </p>
        </div>

        {selectedFile && (
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-medium text-zinc-600 hover:text-[#111111] transition-colors whitespace-nowrap cursor-pointer"
            >
              Cambiar imagen
            </button>
            <button
              type="button"
              onClick={handleResetWorkspace}
              className="text-xs font-medium text-zinc-400 hover:text-[#C81E1E] transition-colors whitespace-nowrap cursor-pointer"
            >
              Limpiar lienzo
            </button>
          </div>
        )}
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Seleccionar imagen para revelar"
      />

      {/* Main 2-Column Darkroom Split */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Canvas: Dropzone / Preview / Interactive Result */}
        <div className="lg:col-span-8 flex flex-col">
          {!selectedFile ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Zona de carga de imágenes. Haz clic o arrastra una foto."
              className={`flex-1 min-h-[460px] rounded-xl border border-dashed transition-colors duration-150 flex flex-col items-center justify-center px-8 py-14 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E] ${
                isDragging
                  ? 'border-[#C81E1E] bg-red-50/30'
                  : 'border-zinc-300 bg-white hover:border-zinc-400'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-zinc-100 text-[#111111] flex items-center justify-center">
                <Upload className="w-5 h-5" strokeWidth={1.75} />
              </div>

              <h2 className="mt-5 font-serif text-2xl sm:text-3xl font-medium text-[#111111]">
                Arrastra tu fotografía aquí
              </h2>
              <p className="mt-2 text-sm text-zinc-500 max-w-md">
                El servidor optimiza la imagen para web, elimina metadatos EXIF y la publica en la
                galería del evento activo.
              </p>

              <span className="mt-6 px-4 py-2 text-xs font-medium text-white bg-[#111111] rounded-md">
                Seleccionar archivo
              </span>

              <div className="mt-6 flex items-center gap-2 text-xs text-zinc-400 font-mono">
                <span>JPEG · PNG · WebP</span>
                <span aria-hidden="true">·</span>
                <span>Máx. 15 MB</span>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden">
              {/* Canvas Top Bar */}
              <div className="px-5 py-3.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-2 text-xs text-zinc-500 font-mono tabular-nums">
                  <span>{formatBytes(selectedFile.size)}</span>
                  {processedImage && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        Salida web {processedImage.width} × {processedImage.height} px (
                        {formatBytes(processedImage.sizeBytes)})
                      </span>
                    </>
                  )}
                </div>

                {processedImage && processedImage.originalUrl && (
                  <div className="inline-flex items-center gap-0.5 p-0.5 bg-zinc-100 border border-zinc-200 rounded-md">
                    <button
                      type="button"
                      onClick={() => setViewMode('compare')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        viewMode === 'compare'
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-zinc-500 hover:text-[#111111]'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Antes / Después</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('bw')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        viewMode === 'bw'
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'text-zinc-500 hover:text-[#111111]'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>B&amp;N puro</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Photo Stage */}
              <div className="relative flex-1 min-h-[400px] sm:min-h-[480px] bg-zinc-950 flex items-center justify-center overflow-hidden">
                {processedImage ? (
                  viewMode === 'compare' && processedImage.originalUrl ? (
                    <BeforeAfterSlider
                      beforeSrc={processedImage.originalUrl}
                      afterSrc={processedImage.processedUrl}
                      alt="Comparación de revelado B&N"
                      darkSurface
                    />
                  ) : (
                    <img
                      src={processedImage.processedUrl}
                      alt="Fotografía revelada en blanco y negro"
                      referrerPolicy="no-referrer"
                      className="max-w-full max-h-[540px] object-contain"
                    />
                  )
                ) : (
                  previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Vista previa original seleccionada"
                      className="max-w-full max-h-[540px] object-contain"
                    />
                  )
                )}

                {isProcessing && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 text-white">
                    <Loader2 className="w-6 h-6 animate-spin" strokeWidth={1.75} />
                    <span className="text-sm font-medium">Revelando y optimizando...</span>
                  </div>
                )}
              </div>

              {/* Post-Processing Action Footer */}
              {processedImage && (
                <div className="px-5 py-4 border-t border-zinc-200 bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-zinc-600">
                    Fotografía publicada en la galería del evento activo.
                  </p>
                  <div className="flex items-center gap-3">
                    <a
                      href={`/api/images/${encodeURIComponent(processedImage.id)}/processed?download=1`}
                      download={`noirlab-${processedImage.id.slice(0, 8)}.jpg`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111111] bg-white border border-zinc-200 hover:border-zinc-300 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Descargar JPEG</span>
                    </a>
                    <button
                      type="button"
                      onClick={onGoToGallery}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Ver en Galería</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 p-4 bg-white border border-red-200 rounded-lg flex items-start gap-3 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Right Panel: Darkroom Filter Parameters (No title input) */}
        <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            {/* Built-in Presets (3 existing) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-600">Perfil de revelado</span>
                <button
                  type="button"
                  onClick={handleResetParams}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-[#111111] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                  <span>Restablecer</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 rounded-md border border-zinc-200/70">
                {FILTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap truncate cursor-pointer ${
                      activePreset === preset.id
                        ? 'bg-white text-[#111111] shadow-xs'
                        : 'text-zinc-600 hover:text-[#111111]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Custom Presets (max 3) */}
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-zinc-500">
                    Mis presets ({customPresets.length}/{MAX_CUSTOM_PRESETS})
                  </span>
                  {customPresets.length < MAX_CUSTOM_PRESETS && !showPresetForm && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPresetForm(true);
                        setPresetError(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111111] hover:text-[#C81E1E] transition-colors cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Guardar actual</span>
                    </button>
                  )}
                </div>

                {showPresetForm && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={32}
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder="Nombre del preset..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs text-[#111111] bg-[#FAFAFA] border border-zinc-300 rounded focus:outline-none focus:border-[#111111]"
                    />
                    <button
                      type="button"
                      disabled={savingPreset}
                      onClick={handleSaveCustomPreset}
                      className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded cursor-pointer disabled:opacity-50"
                    >
                      {savingPreset ? '...' : 'Guardar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPresetForm(false);
                        setNewPresetName('');
                        setPresetError(null);
                      }}
                      className="px-2 py-1.5 text-xs text-zinc-500 hover:text-[#111111] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                )}

                {presetError && <p className="text-[11px] text-red-600">{presetError}</p>}

                {customPresets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customPresets.map((preset) => (
                      <div
                        key={preset.id}
                        className={`inline-flex items-center rounded border text-xs transition-colors ${
                          activePreset === preset.id
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-[#FAFAFA] text-zinc-700 border-zinc-200 hover:border-zinc-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className="px-2.5 py-1 font-medium cursor-pointer max-w-[140px] truncate"
                        >
                          {preset.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCustomPreset(preset.id)}
                          aria-label={`Eliminar preset ${preset.label}`}
                          className={`pr-2 pl-1 py-1 cursor-pointer ${
                            activePreset === preset.id
                              ? 'text-zinc-300 hover:text-white'
                              : 'text-zinc-400 hover:text-[#C81E1E]'
                          }`}
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-4 pt-2 border-t border-zinc-100">
              <SliderControl
                id="lift"
                label="Recuperar sombras (lift)"
                value={params.lift}
                min={0}
                max={0.25}
                step={0.01}
                display={params.lift.toFixed(2)}
                onChange={(v) => updateParam('lift', v)}
              />

              <SliderControl
                id="gamma"
                label="Exposición (gamma)"
                value={params.gamma}
                min={0.65}
                max={1.3}
                step={0.02}
                display={params.gamma.toFixed(2)}
                onChange={(v) => updateParam('gamma', v)}
              />

              <SliderControl
                id="contraste"
                label="Curva de película (contraste)"
                value={params.contraste}
                min={0.7}
                max={2.0}
                step={0.02}
                display={params.contraste.toFixed(2)}
                onChange={(v) => updateParam('contraste', v)}
              />

              <SliderControl
                id="punto_negro"
                label="Punto negro"
                value={params.punto_negro}
                min={0}
                max={0.15}
                step={0.005}
                display={params.punto_negro.toFixed(3)}
                onChange={(v) => updateParam('punto_negro', v)}
              />

              <SliderControl
                id="intensidad"
                label="Grano analógico"
                value={params.intensidad}
                min={0}
                max={0.1}
                step={0.004}
                display={params.intensidad.toFixed(3)}
                onChange={(v) => updateParam('intensidad', v)}
              />

              <SliderControl
                id="tamano_grano"
                label="Tamaño del grano"
                value={params.tamano_grano}
                min={0.6}
                max={2.2}
                step={0.05}
                display={params.tamano_grano.toFixed(2)}
                onChange={(v) => updateParam('tamano_grano', v)}
              />
            </div>

            {/* Max Side Resolution Selector (Web Optimized) */}
            <div className="pt-2 border-t border-zinc-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-600">Lado máximo web</span>
                <span className="text-xs font-mono text-zinc-400 tabular-nums">
                  JPEG {params.calidad_jpeg}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 rounded-md border border-zinc-200/70">
                {MAX_SIDE_OPTIONS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => updateParam('max_lado', size)}
                    className={`py-1.5 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                      params.max_lado === size
                        ? 'bg-white text-[#111111] font-medium shadow-xs'
                        : 'text-zinc-600 hover:text-[#111111]'
                    }`}
                  >
                    {size}px
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Submit CTA */}
          <div className="pt-4 border-t border-zinc-100 space-y-2.5">
            <button
              type="button"
              onClick={handleProcess}
              disabled={!selectedFile || isProcessing}
              className="w-full py-3 px-4 text-sm font-medium text-white bg-[#111111] hover:bg-zinc-800 active:scale-[0.99] rounded-md transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E]"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                  <span>Procesando en servidor...</span>
                </>
              ) : processedImage ? (
                <span>Volver a revelar con estos ajustes</span>
              ) : (
                <span>Revelar y publicar en galería</span>
              )}
            </button>
            <p className="text-[11px] text-zinc-400 text-center">
              Optimizado para web · Sin EXIF · Publicación inmediata
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: SliderControlProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label htmlFor={id} className="text-xs text-zinc-600">
          {label}
        </label>
        <span className="text-xs font-mono text-[#111111] tabular-nums">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-range"
      />
    </div>
  );
}
