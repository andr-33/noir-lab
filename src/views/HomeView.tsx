import { ArrowRight, Camera, Download, QrCode, ShieldCheck } from 'lucide-react';
import processedImg1 from '../../docs/images/processed/IMGP_1.jpg';
import processedImg2 from '../../docs/images/processed/IMGP_2.jpg';
import processedImg3 from '../../docs/images/processed/IMGP_3.jpg';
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
    detail: 'Sin cuentas ni correo. Si no encuentras el QR, escribe el código del evento y entras igual.',
  },
  {
    index: '02',
    icon: Camera,
    title: 'Revelado analógico',
    detail:
      'Tu momento queda capturado con un estilo de película: contraste, sombras y grano.',
  },
  {
    index: '03',
    icon: Download,
    title: 'Encuentra tu foto y descárgala',
    detail: 'Guárdala en tu móvil y compártela donde quieras, sin esperar a que acabe la noche.',
  },
];

const FAQS = [
  {
    question: '¿Cómo recibo la foto?',
    answer: 'Recibes la foto ya revelada por el fotógrafo, lista para compartir.',
  },
  {
    question: '¿Tengo que registrarme o pagar algo?',
    answer: 'No. Entras con el QR o el código del evento y descargas tu foto gratis, sin cuentas ni registros.',
  },
  {
    question: '¿Qué hago si no encuentro el QR en el local?',
    answer: 'Pulsa en «Ver galería del evento» y escribe el código numérico del evento para entrar.',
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
      <section className="relative isolate overflow-hidden py-16 sm:py-24 border-b border-zinc-200 grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
        {/* Decorative background photo collage */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -z-10 right-0 sm:right-4 lg:right-52 top-4 sm:top-6 lg:top-8 w-56 h-56 sm:w-72 sm:h-72 lg:w-[340px] lg:h-[320px] opacity-25 sm:opacity-40 lg:opacity-75"
        >
          {/* Back left card */}
          <div className="absolute left-0 bottom-2 w-[56%] aspect-[3/4] -rotate-8 rounded-2xl overflow-hidden shadow-lg ring-1 ring-black/10 bg-zinc-900">
            <img
              src={processedImg3}
              alt=""
              className="w-full h-full object-cover object-center"
            />
          </div>
          {/* Back right card */}
          <div className="absolute right-0 top-8 w-[52%] aspect-[3/4] rotate-6 rounded-2xl overflow-hidden shadow-lg ring-1 ring-black/10 bg-zinc-900">
            <img
              src={processedImg2}
              alt=""
              className="w-full h-full object-cover object-center"
            />
          </div>
          {/* Front center card */}
          <div className="absolute left-1/2 -translate-x-1/2 top-0 w-[62%] aspect-[3/4] -rotate-6 rounded-2xl overflow-hidden shadow-2xl ring-1 ring-black/15 bg-zinc-900">
            <img
              src={processedImg1}
              alt=""
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>

        <div className="lg:col-span-8">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#C81E1E]">
            Fotografía de eventos con look analógico
          </p>
          <h1
            className="mt-4 font-serif text-4xl sm:text-6xl font-medium text-[#111111] leading-[1.06] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Tu foto de la noche, en tu móvil antes de que acabe la fiesta.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
            Un fotógrafo retrata la fiesta y revela cada foto. Escanea el QR,
            encuentra la tuya y descárgala gratis en cuestión de minutos, sin cuentas ni registros.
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

          <p className="mt-4 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onOpenGallery}
              className="underline underline-offset-4 hover:text-[#111111] transition-colors cursor-pointer"
            >
              ¿No tienes el QR? Escribe el código del evento
            </button>
          </p>
        </div>

        {/* Problem -> Solution Editorial Card */}
        <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              El problema
            </span>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              Muchas discotecas tienen fotógrafo, pero las fotos se quedan ellos. Se publican
              días después en sus redes, y conseguir la tuya es un c*ñazo.
            </p>
          </div>
          <div className="border-t border-zinc-100 pt-5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#C81E1E]">
              La solución
            </span>
            <p className="mt-2 text-sm text-[#111111] leading-relaxed font-medium">
              Un fotógrafo retrata la noche y las fotos llegan directas a ti: reveladas
              en blanco y negro, gratis y en cuestión de minutos.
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

      {/* Closing CTA Section */}
      <section className="py-12 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#111111] tracking-tight">
            Esta noche, sal bien en la foto.
          </h2>
          <p className="mt-2 font-mono text-xs text-zinc-500">
            Gratis · Sin registro · Fotos de fotógrafo, reveladas en B&amp;N
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenGallery}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#111111] hover:bg-zinc-800 active:scale-[0.99] rounded-md transition-all cursor-pointer self-start sm:self-auto shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C81E1E]"
        >
          <span>Ver galería del evento</span>
          <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </section>

      {/* Simple FAQ Section */}
      <section className="py-12 border-t border-zinc-200">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-zinc-400">
          Preguntas frecuentes
        </p>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {FAQS.map((item) => (
            <div
              key={item.question}
              className="bg-white border border-zinc-200 rounded-xl p-6"
            >
              <h3 className="text-sm font-semibold text-[#111111]">{item.question}</h3>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">{item.answer}</p>
            </div>
          ))}
        </div>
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
