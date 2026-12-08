import sharp from 'sharp';

export interface FilterParams {
  lift: number;
  gamma: number;
  contraste: number;
  punto_negro: number;
  intensidad: number;
  tamano_grano: number;
  max_lado: number;
  calidad_jpeg: number;
  seed: number;
}

export const DEFAULT_FILTER_PARAMS: FilterParams = {
  lift: 0.09,
  gamma: 0.9,
  contraste: 1.22,
  punto_negro: 0.045,
  intensidad: 0.032,
  tamano_grano: 1.15,
  max_lado: 1600,
  calidad_jpeg: 84,
  seed: 42,
};

export interface ProcessedResult {
  processedBuffer: Buffer;
  originalBuffer: Buffer;
  width: number;
  height: number;
}

const MAX_INPUT_PIXELS = 40_000_000;

export function isValidImageMagic(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  const isWebp =
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';
  return isJpeg || isPng || isWebp;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGaussianKernel(sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const size = radius * 2 + 1;
  const kernel = new Float32Array(size);
  const twoSigmaSq = 2 * sigma * sigma;
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const val = Math.exp(-(i * i) / twoSigmaSq);
    kernel[i + radius] = val;
    sum += val;
  }
  for (let i = 0; i < size; i++) {
    kernel[i] /= sum;
  }
  return kernel;
}

function gaussianBlurFloat32(
  src: Float32Array,
  width: number,
  height: number,
  sigma: number,
): Float32Array {
  const kernel = buildGaussianKernel(sigma);
  const radius = (kernel.length - 1) >> 1;
  const temp = new Float32Array(width * height);
  const dst = new Float32Array(width * height);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        let sx = x + k;
        if (sx < 0) sx = 0;
        else if (sx >= width) sx = width - 1;
        acc += src[rowOffset + sx] * kernel[k + radius];
      }
      temp[rowOffset + x] = acc;
    }
  }

  // Vertical pass
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        let sy = y + k;
        if (sy < 0) sy = 0;
        else if (sy >= height) sy = height - 1;
        acc += temp[sy * width + x] * kernel[k + radius];
      }
      dst[rowOffset + x] = acc;
    }
  }

  return dst;
}

/**
 * Ejecuta el pipeline exacto del algoritmo Python (OpenCV + NumPy + Pillow):
 * 1. Corrección EXIF -> RGB float32 [0, 1]
 * 2. Levantar sombras y exposición (lift, gamma)
 * 3. Conversión B&N ponderada para tonos de piel (0.34 R + 0.46 G + 0.20 B)
 * 4. Curva sigmoide de película y punto negro
 * 5. Grano analógico con suavizado gaussiano y máscara tonal
 * 6. Redimensionado al lado máximo + exportación JPEG monocromática sin EXIF
 */
export async function processBlackAndWhiteImage(
  rawBuffer: Buffer,
  params: FilterParams = DEFAULT_FILTER_PARAMS,
): Promise<ProcessedResult> {
  // Validación previa de metadatos (protección contra bombas de descompresión)
  const meta = await sharp(rawBuffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  if (!meta.width || !meta.height) {
    throw new Error('No se pudieron leer las dimensiones de la imagen.');
  }

  // Sanitización y orientación EXIF para la copia original (sin metadatos EXIF/GPS)
  const orientedPipeline = sharp(rawBuffer, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();

  // Decodificación RGB limitada a max_lado*2 en entradas masivas para proteger RAM/CPU
  const workingCap = Math.min(4096, params.max_lado * 2);
  const { data: rgbData, info } = await orientedPipeline
    .clone()
    .resize({
      width: workingCap,
      height: workingCap,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .removeAlpha()
    .toColorspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;
  const pixelCount = width * height;

  // LUT exacta de 256 valores para levantar_sombras_y_exposicion(rgb, lift, gamma)
  const shadowLut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = i / 255.0;
    const inv = clamp01(1.0 - v);
    const lifted = clamp01(v + params.lift * inv * Math.sqrt(inv));
    shadowLut[i] = Math.pow(lifted, params.gamma);
  }

  // Constantes de aplicar_curva_pelicula(gray, contraste, punto_negro)
  const blackPoint = params.punto_negro;
  const invBlackRange = 1.0 / Math.max(1e-6, 1.0 - blackPoint);
  const k = params.contraste * 4.5;
  const minV = 1.0 / (1.0 + Math.exp(-k * -0.5));
  const maxV = 1.0 / (1.0 + Math.exp(-k * 0.5));
  const invCurveRange = 1.0 / Math.max(1e-6, maxV - minV);

  const gray = new Float32Array(pixelCount);

  for (let i = 0, p = 0; i < pixelCount; i++, p += 3) {
    const r = shadowLut[rgbData[p]];
    const g = shadowLut[rgbData[p + 1]];
    const b = shadowLut[rgbData[p + 2]];

    // convertir_bn_piel
    const skinGray = clamp01(0.34 * r + 0.46 * g + 0.2 * b);

    // aplicar_curva_pelicula
    const x = clamp01((skinGray - blackPoint) * invBlackRange);
    const sCurve = 1.0 / (1.0 + Math.exp(-k * (x - 0.5)));
    gray[i] = clamp01((sCurve - minV) * invCurveRange);
  }

  // agregar_grano_analogico(gray, intensidad, tamano_grano, seed)
  if (params.intensidad > 0) {
    const rand = mulberry32(params.seed);
    let noise: Float32Array = new Float32Array(pixelCount);
    for (let i = 0; i < pixelCount; i += 2) {
      const u1 = Math.max(1e-7, rand());
      const u2 = rand();
      const mag = Math.sqrt(-2.0 * Math.log(u1));
      const theta = 2.0 * Math.PI * u2;
      noise[i] = mag * Math.cos(theta);
      if (i + 1 < pixelCount) {
        noise[i + 1] = mag * Math.sin(theta);
      }
    }

    if (params.tamano_grano > 0.6) {
      const sigma = Math.max(0.4, (params.tamano_grano - 0.5) * 0.6);
      noise = gaussianBlurFloat32(noise, width, height, sigma);

      let mean = 0;
      for (let i = 0; i < pixelCount; i++) mean += noise[i];
      mean /= pixelCount;

      let variance = 0;
      for (let i = 0; i < pixelCount; i++) {
        const d = noise[i] - mean;
        variance += d * d;
      }
      const std = Math.sqrt(variance / pixelCount);
      if (std > 1e-6) {
        const invStd = 1.0 / std;
        for (let i = 0; i < pixelCount; i++) {
          noise[i] *= invStd;
        }
      }
    }

    const intensity = params.intensidad;
    for (let i = 0; i < pixelCount; i++) {
      const gVal = gray[i];
      const rawMask = 1.0 - 0.55 * Math.pow(gVal, 1.5);
      const tonalMask = rawMask < 0.25 ? 0.25 : rawMask > 1.0 ? 1.0 : rawMask;
      gray[i] = clamp01(gVal + noise[i] * intensity * tonalMask);
    }
  }

  const uint8Gray = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    uint8Gray[i] = Math.round(gray[i] * 255.0);
  }

  // redimensionar_largo_maximo + exportación JPEG monocromática (subsampling 4:4:4)
  let processedPipeline = sharp(uint8Gray, {
    raw: { width, height, channels: 1 },
  });

  if (Math.max(width, height) > params.max_lado) {
    processedPipeline = processedPipeline.resize({
      width: params.max_lado,
      height: params.max_lado,
      fit: 'inside',
      withoutEnlargement: true,
      kernel: sharp.kernel.mitchell,
    });
  }

  const { data: processedBuffer, info: outInfo } = await processedPipeline
    .toColourspace('b-w')
    .jpeg({
      quality: params.calidad_jpeg,
      progressive: true,
      mozjpeg: true,
      optimiseCoding: true,
    })
    .toBuffer({ resolveWithObject: true });

  // Original sanitizado y optimizado para web al mismo tamaño exacto que el resultado B&N (sin EXIF)
  const originalBuffer = await orientedPipeline
    .clone()
    .resize({
      width: outInfo.width,
      height: outInfo.height,
      fit: 'fill',
    })
    .jpeg({
      quality: 78,
      progressive: true,
      mozjpeg: true,
      optimiseCoding: true,
    })
    .toBuffer();

  return {
    processedBuffer,
    originalBuffer,
    width: outInfo.width,
    height: outInfo.height,
  };
}
