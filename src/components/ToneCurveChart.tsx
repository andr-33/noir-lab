import { useMemo } from 'react';
import type { FilterParams } from '../types';
import { sampleToneCurve } from '../utils/toneCurve';

interface ToneCurveChartProps {
  params: Pick<FilterParams, 'lift' | 'gamma' | 'contraste' | 'punto_negro'>;
  compact?: boolean;
}

export function ToneCurveChart({ params, compact = false }: ToneCurveChartProps) {
  const width = 280;
  const height = compact ? 132 : 168;
  const pad = 16;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const { linePath, areaPath, blackPointX } = useMemo(() => {
    const pts = sampleToneCurve(params, 56);
    const coords = pts.map((pt) => ({
      x: pad + pt.x * innerW,
      y: pad + (1 - pt.y) * innerH,
    }));

    const line = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
      .join(' ');
    const area = `${line} L ${(pad + innerW).toFixed(2)} ${(pad + innerH).toFixed(2)} L ${pad.toFixed(2)} ${(pad + innerH).toFixed(2)} Z`;

    return {
      linePath: line,
      areaPath: area,
      blackPointX: pad + Math.min(1, Math.max(0, params.punto_negro)) * innerW,
    };
  }, [params, innerW, innerH]);

  return (
    <div className="w-full">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-[#52525B]">Curva de respuesta tonal</span>
        <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
          k={(params.contraste * 4.5).toFixed(2)} · γ={params.gamma.toFixed(2)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Gráfico de curva tonal sigmoide y recuperación de sombras"
        className="h-auto w-full rounded-lg border border-[#E4E4E7] bg-[#FAFAFA]"
      >
        {/* Subtle 4x4 photographic zone grid */}
        {[0.25, 0.5, 0.75].map((t) => (
          <g key={t} stroke="#E4E4E7" strokeWidth="1">
            <line x1={pad + t * innerW} y1={pad} x2={pad + t * innerW} y2={pad + innerH} />
            <line x1={pad} y1={pad + t * innerH} x2={pad + innerW} y2={pad + t * innerH} />
          </g>
        ))}

        {/* Linear identity reference */}
        <line
          x1={pad}
          y1={pad + innerH}
          x2={pad + innerW}
          y2={pad}
          stroke="#D4D4D8"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Subtle tonal fill under curve */}
        <path d={areaPath} fill="#111111" fillOpacity="0.06" />

        {/* Active transfer curve */}
        <path
          d={linePath}
          fill="none"
          stroke="#111111"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Black point reference marker on baseline */}
        <circle cx={blackPointX} cy={pad + innerH} r="3.5" fill="#DC2626" />
      </svg>

      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#71717A] tabular-nums">
        <span>Sombras</span>
        <span>Medios tonos</span>
        <span>Luces altas</span>
      </div>
    </div>
  );
}
