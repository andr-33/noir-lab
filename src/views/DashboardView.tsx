import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Download,
  Eye,
  Loader2,
  MessageSquare,
  RefreshCw,
  Star,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  createPhotographerAccount,
  fetchDashboardData,
  updateActiveEvent,
} from '../services/api';
import { PromoCardGenerator } from '../components/PromoCardGenerator';
import type { DashboardData } from '../types/photo';
import { formatDateTime } from '../types/photo';

export function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Photographer creation form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  // Active event update form
  const [eventName, setEventName] = useState('');
  const [eventCode, setEventCode] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventMsg, setEventMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchDashboardData();
      setData(next);
      setEventName(next.activeEvent.name);
      setEventCode(next.activeEvent.accessCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreatePhotographer = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateSuccess(null);
    setCreating(true);
    try {
      const created = await createPhotographerAccount({ name, email, password });
      setData((prev) =>
        prev ? { ...prev, photographers: [created, ...prev.photographers] } : prev,
      );
      setName('');
      setEmail('');
      setPassword('');
      setCreateSuccess(`Cuenta creada para ${created.name} (${created.email}).`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'No se pudo crear el fotógrafo.');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateEvent = async (e: FormEvent) => {
    e.preventDefault();
    setEventMsg(null);
    setSavingEvent(true);
    try {
      const updated = await updateActiveEvent({
        name: eventName,
        accessCode: eventCode,
      });
      setData((prev) => (prev ? { ...prev, activeEvent: updated } : prev));
      setEventMsg('Evento activo actualizado.');
    } catch (err) {
      setEventMsg(err instanceof Error ? err.message : 'Error al actualizar evento.');
    } finally {
      setSavingEvent(false);
    }
  };

  const qrUrl =
    typeof window !== 'undefined' && data
      ? `${window.location.origin}/gallery?code=${data.activeEvent.accessCode}`
      : '';

  const handleCopyUrl = async () => {
    if (!qrUrl) return;
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard not available
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-6 sm:px-8 py-10 sm:py-14 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-zinc-200">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#C81E1E]">
            Administración
          </p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111]">
            Dashboard del evento
          </h1>
          {data && (
            <p className="mt-2 text-xs font-mono text-zinc-400">
              Almacenamiento: {data.storageMode === 'supabase' ? 'Supabase (Producción)' : 'Modo local de desarrollo'}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111111] bg-white border border-zinc-200 hover:border-zinc-300 rounded-md transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          <span>Actualizar</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-white border border-red-200 rounded-lg flex items-center gap-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Metrics Grid */}
      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <MetricCard
              icon={Camera}
              label="Fotos subidas"
              value={data.metrics.uploadedPhotos}
            />
            <MetricCard
              icon={Download}
              label="Descargas totales"
              value={data.metrics.totalDownloads}
            />
            <MetricCard
              icon={Eye}
              label="Vistas totales"
              value={data.metrics.totalViews}
            />
            <MetricCard
              icon={Users}
              label="Vistas únicas"
              value={data.metrics.uniqueViews}
            />
          </div>

          {/* Active Event QR & Code Configuration */}
          <div className="bg-white border border-zinc-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#111111]">Evento activo y enlace QR</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Comparte este enlace en tu código QR para que los invitados entren directo sin
              escribir el código.
            </p>

            <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <code className="flex-1 px-3.5 py-2.5 text-xs font-mono bg-[#FAFAFA] border border-zinc-200 rounded-md text-[#111111] truncate">
                {qrUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Copiar enlace QR</span>
                  </>
                )}
              </button>
            </div>

            <form
              onSubmit={handleUpdateEvent}
              className="mt-5 pt-5 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
            >
              <div className="sm:col-span-6">
                <label htmlFor="event-name" className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Nombre del evento
                </label>
                <input
                  id="event-name"
                  type="text"
                  maxLength={80}
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="event-code" className="block text-xs font-medium text-zinc-600 mb-1.5">
                  Código numérico
                </label>
                <input
                  id="event-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  maxLength={8}
                  value={eventCode}
                  onChange={(e) => setEventCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3.5 py-2 text-sm font-mono text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={savingEvent}
                  className="w-full py-2 px-4 text-xs font-medium text-[#111111] bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingEvent ? 'Guardando...' : 'Guardar evento'}
                </button>
              </div>
              {eventMsg && (
                <p className="sm:col-span-12 text-xs text-zinc-600">{eventMsg}</p>
              )}
            </form>
          </div>

          {/* Promo Card QR Generator */}
          <PromoCardGenerator
            defaultUrl={qrUrl}
            defaultCode={data.activeEvent.accessCode}
          />

          {/* 2-Column Split: Photographers Management + Feedback List */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Photographer Creation Form & List */}
            <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 space-y-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-zinc-100 text-[#111111] flex items-center justify-center">
                  <UserPlus className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#111111]">Crear fotógrafo</h2>
                  <p className="text-xs text-zinc-500">
                    Acceso a Studio, comparación y gestión de fotos.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreatePhotographer} className="space-y-3.5">
                <div>
                  <label htmlFor="photo-name" className="block text-xs font-medium text-zinc-600 mb-1">
                    Nombre
                  </label>
                  <input
                    id="photo-name"
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Ana Morales"
                    className="w-full px-3.5 py-2 text-sm text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label htmlFor="photo-email" className="block text-xs font-medium text-zinc-600 mb-1">
                    Correo electrónico
                  </label>
                  <input
                    id="photo-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ana@noirlab.com"
                    className="w-full px-3.5 py-2 text-sm text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label htmlFor="photo-pass" className="block text-xs font-medium text-zinc-600 mb-1">
                    Contraseña
                  </label>
                  <input
                    id="photo-pass"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full px-3.5 py-2 text-sm text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
                  />
                </div>

                {createError && (
                  <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded p-2.5">
                    {createError}
                  </p>
                )}
                {createSuccess && (
                  <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded p-2.5">
                    {createSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={creating}
                  className="w-full py-2.5 px-4 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Crear cuenta de fotógrafo</span>
                </button>
              </form>

              <div className="pt-4 border-t border-zinc-100">
                <h3 className="text-xs font-medium text-zinc-500 mb-3">
                  Fotógrafos registrados ({data.photographers.length})
                </h3>
                {data.photographers.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    Aún no hay fotógrafos creados.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100">
                    {data.photographers.map((p) => (
                      <li key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111111] truncate">{p.name}</p>
                          <p className="text-xs text-zinc-500 font-mono truncate">{p.email}</p>
                        </div>
                        <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                          {formatDateTime(p.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Post-Download Feedback List */}
            <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-md bg-zinc-100 text-[#111111] flex items-center justify-center">
                    <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#111111]">
                      Feedback de invitados
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Respuestas opcionales después de descargar una foto.
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">
                  {data.feedback.length}
                </span>
              </div>

              {data.feedback.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-400">
                  Aún no hay respuestas de feedback en este evento.
                </div>
              ) : (
                <ul className="divide-y divide-zinc-100 mt-2">
                  {data.feedback.map((item) => (
                    <li key={item.id} className="py-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1" aria-label={`${item.rating} de 5 estrellas`}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3.5 h-3.5 ${
                                star <= item.rating
                                  ? 'fill-[#111111] text-[#111111]'
                                  : 'text-zinc-200'
                              }`}
                              strokeWidth={1.5}
                            />
                          ))}
                          <span className="ml-1.5 font-mono text-xs text-zinc-500 tabular-nums">
                            {item.rating}/5
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                      {item.comment ? (
                        <p className="text-sm text-zinc-700 leading-relaxed">{item.comment}</p>
                      ) : (
                        <p className="text-xs text-zinc-400 italic">Sin comentario escrito.</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: number;
}) {
  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-500">{label}</span>
        <Icon className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
      </div>
      <p className="mt-3 font-mono text-3xl font-semibold text-[#111111] tabular-nums">
        {value.toLocaleString('es-ES')}
      </p>
    </div>
  );
}
