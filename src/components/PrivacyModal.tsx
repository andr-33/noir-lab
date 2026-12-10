import { ShieldCheck, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyModal({ open, onClose }: PrivacyModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Aviso de Privacidad y Cookies"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-white border border-zinc-200 rounded-xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-5 border-b border-zinc-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-zinc-100 text-[#111111] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111111]">
                Aviso de Privacidad y Cookies
              </h2>
              <p className="text-xs text-zinc-500">Fotografía de evento · Cookies técnicas mínimas</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar aviso de privacidad"
            className="w-8 h-8 rounded-md text-zinc-400 hover:text-[#111111] hover:bg-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm text-zinc-600 leading-relaxed overflow-y-auto">
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111] mb-1.5">
              1. Fotografía en eventos
            </h3>
            <p>
              Las imágenes publicadas en esta galería fueron capturadas durante el evento activo y
              están disponibles únicamente mediante el código numérico proporcionado en el lugar.
              Eliminamos los metadatos EXIF y de ubicación de cada fotografía antes de publicarla.
            </p>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111] mb-1.5">
              2. Sin cuentas de invitados
            </h3>
            <p>
              No solicitamos nombre, correo electrónico ni registro para ver o descargar tus fotos.
              Los comentarios enviados tras una descarga son completamente opcionales y anónimos.
            </p>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111] mb-1.5">
              3. Cookies técnicas mínimas
            </h3>
            <p>
              Utilizamos únicamente cookies técnicas esenciales (sin publicidad ni rastreadores de
              terceros):
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-zinc-500 list-disc pl-5">
              <li>
                <span className="font-mono text-[#111111]">noir_event_code</span>: recuerda que
                ingresaste el código válido del evento.
              </li>
              <li>
                <span className="font-mono text-[#111111]">noir_vid</span>: identificador aleatorio
                anónimo para medir visitas únicas a la galería.
              </li>
              <li>
                <span className="font-mono text-[#111111]">noir_session</span>: sesión segura
                exclusiva para fotógrafos y administradores.
              </li>
            </ul>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111] mb-1.5">
              4. Retiro de fotografías
            </h3>
            <p>
              Si deseas solicitar la eliminación inmediata de una fotografía en la que apareces,
              acércate al fotógrafo del evento o al equipo organizador.
            </p>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-zinc-100 bg-[#FAFAFA] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
