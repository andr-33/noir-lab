import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, KeyRound, Loader2 } from 'lucide-react';
import { verifyEventCode } from '../services/api';

interface EventCodeModalProps {
  open: boolean;
  initialError?: string | null;
  onUnlocked: (eventName: string, code: string) => void;
  onBackHome: () => void;
}

export function EventCodeModal({
  open,
  initialError,
  onUnlocked,
  onBackHome,
}: EventCodeModalProps) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const digitsOnly = code.replace(/\D/g, '');
    if (digitsOnly.length < 4) {
      setError('Ingresa el código numérico del evento (mínimo 4 dígitos).');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await verifyEventCode(digitsOnly);
      onUnlocked(res.eventName, digitsOnly);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código de evento incorrecto.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = error ?? initialError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Código de acceso del evento"
      className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-white border border-zinc-200 rounded-xl shadow-2xl p-6 sm:p-7">
        <div className="w-10 h-10 rounded-lg bg-zinc-100 text-[#111111] flex items-center justify-center">
          <KeyRound className="w-5 h-5" strokeWidth={1.75} />
        </div>

        <h2 className="mt-4 font-serif text-2xl font-medium text-[#111111]">
          Código del evento
        </h2>
        <p className="mt-1.5 text-sm text-zinc-500 leading-relaxed">
          Ingresa el código numérico que aparece junto al QR del evento para ver y descargar las
          fotografías.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="event-code-input" className="sr-only">
              Código numérico del evento
            </label>
            <input
              id="event-code-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              autoFocus
              value={code}
              onChange={(e) => {
                setError(null);
                setCode(e.target.value.replace(/\D/g, ''));
              }}
              placeholder="Ej. 2026"
              className="w-full px-4 py-3 text-center font-mono text-2xl tracking-[0.35em] text-[#111111] placeholder:text-zinc-300 placeholder:tracking-normal placeholder:text-base bg-[#FAFAFA] border border-zinc-300 rounded-md focus:outline-none focus:border-[#111111]"
            />
          </div>

          {displayError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{displayError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || code.length < 4}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                <span>Verificando...</span>
              </>
            ) : (
              <span>Entrar a la galería</span>
            )}
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="w-full py-1.5 text-xs font-medium text-zinc-500 hover:text-[#111111] transition-colors cursor-pointer"
          >
            Volver al inicio
          </button>
        </form>
      </div>
    </div>
  );
}
