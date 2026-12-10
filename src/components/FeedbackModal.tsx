import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Loader2, Star, X } from 'lucide-react';
import { submitFeedback } from '../services/api';

interface FeedbackModalProps {
  open: boolean;
  photoId: string | null;
  onClose: () => void;
}

export function FeedbackModal({ open, photoId, onClose }: FeedbackModalProps) {
  const [rating, setRating] = useState<number>(0);
  const [hovered, setHovered] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setRating(0);
    setHovered(0);
    setComment('');
    setSubmitted(false);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      setError('Elige una calificación de 1 a 5 estrellas.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitFeedback({ photoId, rating, comment });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar tu opinión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Opinión opcional tras descarga"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Feedback opcional
          </span>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="w-7 h-7 rounded-md text-zinc-400 hover:text-[#111111] hover:bg-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {submitted ? (
          <div className="p-7 text-center space-y-3">
            <div className="w-10 h-10 mx-auto rounded-full bg-zinc-100 text-[#111111] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h3 className="font-serif text-2xl font-medium text-[#111111]">
              ¡Gracias por tu opinión!
            </h3>
            <p className="text-sm text-zinc-500">
              Nos ayuda a mejorar la experiencia de Noir Lab en los próximos eventos.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-3 px-5 py-2 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
            >
              Volver a la galería
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div>
              <h3 className="font-serif text-2xl font-medium text-[#111111]">
                ¿Qué te pareció tu foto?
              </h3>
              <p className="mt-1 text-sm text-zinc-500">
                Tu descarga comenzó. Si tienes 5 segundos, cuéntanos cómo fue tu experiencia.
              </p>
            </div>

            {/* Star Rating */}
            <div className="flex items-center justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= (hovered || rating);
                return (
                  <button
                    key={value}
                    type="button"
                    onMouseEnter={() => setHovered(value)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => {
                      setRating(value);
                      setError(null);
                    }}
                    aria-label={`${value} de 5 estrellas`}
                    className="p-1.5 rounded-md transition-transform hover:scale-110 cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 transition-colors ${
                        active ? 'fill-[#111111] text-[#111111]' : 'text-zinc-300'
                      }`}
                      strokeWidth={1.5}
                    />
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="feedback-comment" className="block text-xs font-medium text-zinc-600 mb-1.5">
                Comentario (opcional)
              </label>
              <textarea
                id="feedback-comment"
                rows={3}
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="¿Te gustó la calidad, velocidad o estilo B&N?"
                className="w-full px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-zinc-400 bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111] resize-none"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-2 text-xs font-medium text-zinc-500 hover:text-[#111111] transition-colors cursor-pointer"
              >
                Ahora no
              </button>
              <button
                type="submit"
                disabled={submitting || rating < 1}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors cursor-pointer disabled:opacity-40"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Enviar opinión</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
