import type { FilterParams } from '../types';

function clamp01(v: number): number {
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

/**
 * Evalúa la curva de transferencia tonal exacta del algoritmo Python:
 * levantar_sombras_y_exposicion -> aplicar_curva_pelicula.
 */
export function evaluateToneTransfer(input: number, params: Pick<FilterParams, 'lift' | 'gamma' | 'contraste' | 'punto_negro'>): number {
  const v = clamp01(input);
  const inv = 1.0 - v;
  const lifted = clamp01(v + params.lift * inv * Math.sqrt(inv));
  const exposed = Math.pow(lifted, params.gamma);

  const blackDenom = Math.max(1e-6, 1.0 - params.punto_negro);
  const x = clamp01((exposed - params.punto_negro) / blackDenom);

  const k = params.contraste * 4.5;
  const sCurve = 1.0 / (1.0 + Math.exp(-k * (x - 0.5)));
  const minV = 1.0 / (1.0 + Math.exp(-k * -0.5));
  const maxV = 1.0 / (1.0 + Math.exp(-k * 0.5));

  return clamp01((sCurve - minV) / (maxV - minV));
}

export function sampleToneCurve(
  params: Pick<FilterParams, 'lift' | 'gamma' | 'contraste' | 'punto_negro'>,
  steps = 48,
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const x = i / steps;
    points.push({ x, y: evaluateToneTransfer(x, params) });
  }
  return points;
}
