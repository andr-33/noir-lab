import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, QrCode, RotateCcw } from 'lucide-react';
import qrcode from 'qrcode-generator';

interface PromoCardGeneratorProps {
  defaultUrl: string;
  defaultCode: string;
}

const DEFAULT_HEADLINE = 'Tu foto de la noche, en tu móvil.';
const DEFAULT_SUBLINE = 'Escanea el QR y descárgala gratis';
const QR_SIZE = 240;
const QR_PAD = 4;

function isFinderModule(r: number, c: number, count: number): boolean {
  const topLeft = r < 7 && c < 7;
  const topRight = r < 7 && c >= count - 7;
  const bottomLeft = r >= count - 7 && c < 7;
  return topLeft || topRight || bottomLeft;
}

function isCenterCutout(r: number, c: number, count: number): boolean {
  const center = (count - 1) / 2;
  const radius = count * 0.135;
  return Math.hypot(r - center, c - center) <= radius;
}

function buildQrSvgMarkup(urlText: string): string {
  const qr = qrcode(0, 'H');
  qr.addData(urlText || 'https://noirlab.app/gallery');
  qr.make();

  const count = qr.getModuleCount();
  const cell = (QR_SIZE - QR_PAD * 2) / count;

  let modulesSvg = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qr.isDark(r, c)) continue;
      if (isFinderModule(r, c, count)) continue;
      if (isCenterCutout(r, c, count)) continue;

      const x = (QR_PAD + c * cell).toFixed(2);
      const y = (QR_PAD + r * cell).toFixed(2);
      const w = (cell + 0.15).toFixed(2);
      const rx = (cell * 0.18).toFixed(2);
      modulesSvg += `<rect x="${x}" y="${y}" width="${w}" height="${w}" rx="${rx}" fill="#111111"/>`;
    }
  }

  const finderPositions: Array<[number, number]> = [
    [QR_PAD, QR_PAD],
    [QR_PAD + (count - 7) * cell, QR_PAD],
    [QR_PAD, QR_PAD + (count - 7) * cell],
  ];

  const findersSvg = finderPositions
    .map(([fx, fy]) => {
      const outer = cell * 7;
      const stroke = cell;
      const inner = cell * 3;
      const innerOffset = cell * 2;
      return `
        <rect x="${(fx + stroke / 2).toFixed(2)}" y="${(fy + stroke / 2).toFixed(2)}"
          width="${(outer - stroke).toFixed(2)}" height="${(outer - stroke).toFixed(2)}"
          rx="${(cell * 1.4).toFixed(2)}" fill="none" stroke="#C81E1E" stroke-width="${stroke.toFixed(2)}" />
        <rect x="${(fx + innerOffset).toFixed(2)}" y="${(fy + innerOffset).toFixed(2)}"
          width="${inner.toFixed(2)}" height="${inner.toFixed(2)}"
          rx="${(cell * 0.65).toFixed(2)}" fill="#C81E1E" />
      `;
    })
    .join('');

  const cx = QR_SIZE / 2;
  const cy = QR_SIZE / 2;
  const emblemSvg = `
    <circle cx="${cx}" cy="${cy}" r="24" fill="#FFFFFF" />
    <rect x="${cx - 17}" y="${cy - 12}" width="34" height="25" rx="5.5" fill="#111111" />
    <path d="M ${cx - 7} ${cy - 12} L ${cx - 4.5} ${cy - 16.5} L ${cx + 4.5} ${cy - 16.5} L ${cx + 7} ${cy - 12} Z" fill="#111111" />
    <circle cx="${cx}" cy="${cy + 0.5}" r="7.5" fill="#FFFFFF" />
    <circle cx="${cx}" cy="${cy + 0.5}" r="4.6" fill="#111111" />
    <circle cx="${cx + 11.5}" cy="${cy - 6.5}" r="2" fill="#C81E1E" />
  `;

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${QR_SIZE} ${QR_SIZE}" shape-rendering="geometricPrecision" class="w-full h-full block">
      <rect width="${QR_SIZE}" height="${QR_SIZE}" fill="#FFFFFF" />
      ${modulesSvg}
      ${findersSvg}
      ${emblemSvg}
    </svg>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function PromoCardGenerator({ defaultUrl, defaultCode }: PromoCardGeneratorProps) {
  const [url, setUrl] = useState(defaultUrl);
  const [code, setCode] = useState(defaultCode);
  const [headline, setHeadline] = useState(DEFAULT_HEADLINE);
  const [subline, setSubline] = useState(DEFAULT_SUBLINE);
  const [exporting, setExporting] = useState(false);

  const prevDefaultsRef = useRef({ url: defaultUrl, code: defaultCode });

  // Sincroniza automáticamente si el admin actualiza el evento activo arriba
  useEffect(() => {
    const prev = prevDefaultsRef.current;
    if (url === prev.url) setUrl(defaultUrl);
    if (code === prev.code) setCode(defaultCode);
    prevDefaultsRef.current = { url: defaultUrl, code: defaultCode };
  }, [defaultUrl, defaultCode, url, code]);

  const qrSvgMarkup = useMemo(() => buildQrSvgMarkup(url.trim()), [url]);

  const handleReset = () => {
    setUrl(defaultUrl);
    setCode(defaultCode);
    setHeadline(DEFAULT_HEADLINE);
    setSubline(DEFAULT_SUBLINE);
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      await document.fonts.ready;

      const scale = 3;
      const W = 315;
      const H = 460;
      const canvas = document.createElement('canvas');
      canvas.width = W * scale;
      canvas.height = H * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.scale(scale, scale);

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(0, 0, W, H, 22);
      ctx.fill();

      const svgBlob = new Blob([qrSvgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, (W - 224) / 2, 24, 224, 224);
          URL.revokeObjectURL(svgUrl);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(svgUrl);
          resolve();
        };
        img.src = svgUrl;
      });

      ctx.textAlign = 'center';

      ctx.fillStyle = '#111111';
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Noir Lab', W / 2, 286);

      ctx.fillStyle = '#111111';
      ctx.font = '500 23px "Cormorant Garamond", serif';
      const words = headline.trim().split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > 260 && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);
      lines.slice(0, 2).forEach((line, idx) => {
        ctx.fillText(line, W / 2, 317 + idx * 24);
      });

      ctx.fillStyle = '#52525B';
      ctx.font = '400 12.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(subline.trim(), W / 2, lines.length > 1 ? 366 : 346);

      ctx.strokeStyle = '#F4F4F5';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(24, 396);
      ctx.lineTo(W - 24, 396);
      ctx.stroke();

      ctx.fillStyle = '#C81E1E';
      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      ctx.fillText('REVELADO ANALÓGICO · SIN REGISTRO', W / 2, 417);

      const trimmedCode = code.trim();
      if (trimmedCode) {
        ctx.fillStyle = '#71717A';
        ctx.font = '400 10px "JetBrains Mono", monospace';
        ctx.fillText(`Código del evento: ${trimmedCode}`, W / 2, 434);
      }

      const link = document.createElement('a');
      link.download = `noir-lab-tarjeta-${trimmedCode || 'qr'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const trimmedCode = code.trim();
    const codeHtml = trimmedCode
      ? `<span class="code-line">Código del evento: <strong>${escapeHtml(trimmedCode)}</strong></span>`
      : '';

    doc.open();
    doc.write(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>Tarjeta QR · Noir Lab</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;600&display=swap" rel="stylesheet" />
    <style>
      @page { size: auto; margin: 12mm; }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .card {
        width: 63mm;
        height: 92mm;
        border-radius: 4.5mm;
        border: 0.3mm solid #d4d4d8;
        padding: 5mm 5mm 4.5mm;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        background: #ffffff;
      }
      .qr { width: 45mm; height: 45mm; }
      .copy { text-align: center; width: 100%; }
      .brand {
        font-family: 'Plus Jakarta Sans', sans-serif;
        font-size: 16pt;
        font-weight: 600;
        letter-spacing: -0.025em;
        color: #111111;
      }
      .headline {
        margin-top: 2mm;
        font-family: 'Cormorant Garamond', serif;
        font-size: 15pt;
        font-weight: 500;
        line-height: 1.08;
        letter-spacing: -0.02em;
        color: #111111;
      }
      .subline {
        margin-top: 1.5mm;
        font-family: 'Plus Jakarta Sans', sans-serif;
        font-size: 8.5pt;
        color: #52525b;
      }
      .footer {
        width: 100%;
        border-top: 0.25mm solid #f4f4f5;
        padding-top: 2.2mm;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1mm;
      }
      .mono {
        font-family: 'JetBrains Mono', monospace;
        font-size: 6.5pt;
        font-weight: 500;
        text-transform: uppercase;
        letter-spacing: 0.16em;
        color: #C81E1E;
      }
      .code-line {
        font-family: 'JetBrains Mono', monospace;
        font-size: 7pt;
        color: #71717a;
        letter-spacing: 0.08em;
      }
      .code-line strong { color: #111111; font-weight: 500; }
    </style>
  </head>
  <body>
    <article class="card">
      <div class="qr">${qrSvgMarkup}</div>
      <div class="copy">
        <div class="brand">Noir Lab</div>
        <h2 class="headline">${escapeHtml(headline)}</h2>
        <p class="subline">${escapeHtml(subline)}</p>
      </div>
      <footer class="footer">
        <span class="mono">Revelado analógico · Sin registro</span>
        ${codeHtml}
      </footer>
    </article>
  </body>
</html>`);
    doc.close();

    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1000);
      }, 250);
    };
  };

  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-zinc-100 text-[#111111] flex items-center justify-center">
            <QrCode className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#111111]">
              Tarjeta promocional QR
            </h2>
            <p className="text-xs text-zinc-500">
              Genera tarjetas físicas o digitales listas para imprimir con el acceso directo a la galería.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-[#111111] bg-[#FAFAFA] border border-zinc-200 hover:border-zinc-300 rounded-md transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Usar evento activo</span>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Vista previa de la tarjeta */}
        <div className="lg:col-span-5 flex justify-center bg-[#FAFAFA] border border-zinc-200 rounded-xl p-6 sm:p-8">
          <article
            aria-label="Vista previa de tarjeta promocional Noir Lab"
            className="w-[315px] h-[460px] bg-white rounded-[22px] border border-zinc-200 shadow-lg px-6 pt-6 pb-[22px] flex flex-col items-center justify-between shrink-0"
          >
            <div
              className="w-[224px] h-[224px] flex items-center justify-center"
              aria-label="Código QR de acceso a la galería"
              dangerouslySetInnerHTML={{ __html: qrSvgMarkup }}
            />

            <div className="w-full text-center flex flex-col items-center">
              <div className="font-sans text-[24px] font-semibold tracking-tight text-[#111111] leading-[1.1]">
                Noir Lab
              </div>
              <h3
                className="mt-2 font-serif text-[23px] font-medium leading-[1.08] tracking-tight text-[#111111]"
                style={{ textWrap: 'balance' }}
              >
                {headline}
              </h3>
              <p className="mt-[7px] font-sans text-[12.5px] leading-[1.4] text-zinc-600">
                {subline}
              </p>
            </div>

            <footer className="w-full border-t border-zinc-100 pt-[11px] flex flex-col items-center gap-1">
              <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-[#C81E1E]">
                Revelado analógico · Sin registro
              </span>
              {code.trim() && (
                <span className="font-mono text-[10px] text-zinc-500 tracking-[0.08em]">
                  Código del evento: <strong className="text-[#111111] font-medium">{code.trim()}</strong>
                </span>
              )}
            </footer>
          </article>
        </div>

        {/* Controles de personalización y exportación */}
        <div className="lg:col-span-7 space-y-4">
          <div>
            <label
              htmlFor="promo-url"
              className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-zinc-500 mb-1.5"
            >
              URL de la galería
            </label>
            <input
              id="promo-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://tu-dominio.com/gallery?code=4821"
              className="w-full px-3.5 py-2 text-sm font-mono text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="promo-code"
                className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-zinc-500 mb-1.5"
              >
                Código del evento (opcional)
              </label>
              <input
                id="promo-code"
                type="text"
                maxLength={12}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Vacío para ocultar"
                className="w-full px-3.5 py-2 text-sm font-mono text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label
                htmlFor="promo-subline"
                className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-zinc-500 mb-1.5"
              >
                Texto secundario
              </label>
              <input
                id="promo-subline"
                type="text"
                maxLength={60}
                value={subline}
                onChange={(e) => setSubline(e.target.value)}
                className="w-full px-3.5 py-2 text-sm text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="promo-headline"
              className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-zinc-500 mb-1.5"
            >
              Titular principal
            </label>
            <input
              id="promo-headline"
              type="text"
              maxLength={70}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3.5 py-2 text-sm text-[#111111] bg-[#FAFAFA] border border-zinc-200 rounded-md focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-[#111111] hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Imprimir / Guardar PDF (63×92 mm)</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPng()}
              disabled={exporting}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#111111] bg-white border border-zinc-200 hover:border-[#111111] rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{exporting ? 'Exportando...' : 'Descargar PNG'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
