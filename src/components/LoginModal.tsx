import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, Loader2, Lock, X } from 'lucide-react';
import { loginStaff } from '../services/api';
import type { AuthUser } from '../types/photo';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export function LoginModal({ open, onClose, onSuccess }: LoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await loginStaff(email, password);
      setEmail('');
      setPassword('');
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciales inválidas.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ingresar al equipo Noir Lab"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-zinc-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-zinc-100 text-[#111111] flex items-center justify-center">
              <Lock className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111111]">Ingresar</h2>
              <p className="text-xs text-zinc-500">Acceso exclusivo para equipo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-md text-zinc-400 hover:text-[#111111] hover:bg-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-zinc-600 mb-1.5">
              Correo electrónico
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoFocus
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fotografo@noirlab.com"
              className="w-full px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-zinc-400 bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-zinc-600 mb-1.5">
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-zinc-400 bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                <span>Verificando...</span>
              </>
            ) : (
              <span>Iniciar sesión</span>
            )}
          </button>

          <p className="text-[11px] text-zinc-400 text-center leading-relaxed pt-1">
            Las cuentas de fotógrafo son creadas únicamente por el administrador del evento. Los
            invitados no necesitan cuenta.
          </p>
        </form>
      </div>
    </div>
  );
}
