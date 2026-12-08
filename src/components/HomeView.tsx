import { ArrowRight, Camera, Download, QrCode, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../types/photo';

interface HomeViewProps {
  user: AuthUser | null;
  onOpenGallery: () => void;
  onOpenStudio: () => void;
  onOpenDashboard: () => void;
  onOpenLogin: () => void;
  onOpenPrivacy: () => void;
}

const STEPS = [
  {
    index: '01',
    icon: QrCode,
    title: 'Escanea el QR del evento',
    detail: 'Sin crear cuentas ni dejar tu correo. Ingresa directo con el código numérico del evento.',
  },
  {
    index: '02',
    icon: Camera,
    title: 'Revelado analógico en minutos',
    detail: 'Cada captura pasa por nuestro laboratorio B&N para entregarte un retrato editorial, no una foto comprimida.',
  },
  {
    index: '03',
    icon: Download,
    title: 'Encuentra y descarga al instante',
    detail: 'Guarda tu recuerdo en alta calidad directamente en tu teléfono antes de que termine la noche.',
  },
];

export function HomeView({
  user,
  onOpenGallery,
  onOpenStudio,
  onOpenDashboard,
  onOpenLogin,
  onOpenPrivacy,
}: HomeViewProps) {
  return (
    <div className="max-w-[1360px] mx-auto px-6 sm:px-8">
      {/* Hero Section */}
      <section className="py-16 sm:py-24 border-b border-zinc-200 grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
        <div className="lg:col-span-8">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#C81E1E]">
            Fotografía de eventos en blanco y negro
          </p>
          <h1
            className="mt-4 font-serif text-4xl sm:text-6xl font-medium text-[#111111] leading-[1.06] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Tus fotos de la noche no deberían perderse en redes sociales.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
            En clubes y fiestas, las mejores fotos suelen quedar enterradas en álbumes que nadie
            vuelve a encontrar. Noir Lab convierte cada captura en un recuerdo revelado
            profesionalmente en blanco y negro, disponible en minutos desde un código QR.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onOpenGallery}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#111111] hover:bg-zinc-800 active:scale-[0.99] rounded-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E]"
            >
              <span>Ver galería del evento</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>

            {user ? (
              <>
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#111111] bg-white border border-zinc-300 hover:border-[#111111] rounded-md transition-colors cursor-pointer"
                >
                  <span>Ir a Studio</span>
                </button>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={onOpenDashboard}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#111111] bg-white border border-zinc-300 hover:border-[#111111] rounded-md transition-colors cursor-pointer"
                  >
                    <span>Ir a Dashboard</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#111111] bg-white border border-zinc-300 hover:border-[#111111] rounded-md transition-colors cursor-pointer"
              >
                <span>Ingresar</span>
              </button>
            )}
          </div>
        </div>

        {/* Problem -> Solution Editorial Card */}
        <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              El problema
            </span>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              Fotos tomadas en eventos que tardan días en publicarse, pierden calidad en redes y
              desaparecen entre cientos de historias.
            </p>
          </div>
          <div className="border-t border-zinc-100 pt-5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#C81E1E]">
              La solución
            </span>
            <p className="mt-2 text-sm text-[#111111] leading-relaxed font-medium">
              Revelado analógico B&amp;N optimizado para web, listo para descargar en tu móvil en
              minutos y sin registrarte.
            </p>
          </div>
        </div>
      </section>

      {/* 3-Step Live Flow */}
      <section className="py-16 grid grid-cols-1 md:grid-cols-3 gap-8">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.index}
              className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#C81E1E] tabular-nums">
                    {step.index}
                  </span>
                  <Icon className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                </div>
                <h2 className="mt-5 text-base font-semibold text-[#111111]">{step.title}</h2>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">{step.detail}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Privacy Reassurance Strip */}
      <section className="pb-12">
        <div className="bg-white border border-zinc-200 rounded-xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 text-sm text-zinc-600">
            <ShieldCheck className="w-4 h-4 text-[#111111] shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} />
            <span>
              Sin registro para invitados ni rastreo publicitario. Solo cookies técnicas mínimas.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[#C81E1E] transition-colors self-start sm:self-auto cursor-pointer whitespace-nowrap"
          >
            Leer Aviso de Privacidad
          </button>
        </div>
      </section>
    </div>
  );
}
