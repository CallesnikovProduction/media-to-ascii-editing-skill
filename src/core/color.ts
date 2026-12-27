/** Multipliers in sRGB signal space; every neutral setting is 1. */
export interface AsciiColorOptions {
  /** RGB exposure multiplier. */
  readonly brightness?: number;
  /** Contrast around a fixed midpoint of 0.5. */
  readonly contrast?: number;
  /** Chroma multiplier; zero gives grayscale. */
  readonly saturation?: number;
  /** Reciprocal exponent: values above 1 lift midtones. */
  readonly gamma?: number;
}

function luma(red: number, green: number, blue: number): number {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function factor(name: string, value: number, positive = false): number {
  if (!Number.isFinite(value) || (positive ? value <= 0 : value < 0)) {
    throw new RangeError(`${name} must be a ${positive ? 'positive' : 'non-negative'} finite number.`);
  }
  return value;
}

export function resolveColorOptions({
  brightness = 1,
  contrast = 1,
  saturation = 1,
  gamma = 1,
}: AsciiColorOptions): Required<AsciiColorOptions> {
  return {
    brightness: factor('brightness', brightness),
    contrast: factor('contrast', contrast),
    saturation: factor('saturation', saturation),
    gamma: factor('gamma', gamma, true),
  };
}

const clampUnit = (value: number): number => Math.min(1, Math.max(0, value));

export function createColorTransform(options: Required<AsciiColorOptions>) {
  const {brightness, contrast, saturation, gamma} = options;
  const inverseGamma = 1 / gamma;
  const tone = (value: number) => {
    const exposed = clampUnit((value / 255) * brightness);
    const contrasted = clampUnit((exposed - 0.5) * contrast + 0.5);
    return gamma === 1 || contrasted === 1 ? contrasted : Math.pow(contrasted, inverseGamma);
  };
  const saturate = (value: number, gray: number) => clampUnit(gray + (value - gray) * saturation);

  return (red: number, green: number, blue: number, output: Uint8ClampedArray, offset: number) => {
    const r = tone(red);
    const g = tone(green);
    const b = tone(blue);
    // Exact grayscale has no chroma; rounding in luma must not invent it at high saturation.
    const gray = r === g && g === b ? r : luma(r, g, b);
    const rr = saturate(r, gray);
    const gg = saturate(g, gray);
    const bb = saturate(b, gray);
    output[offset] = rr * 255;
    output[offset + 1] = gg * 255;
    output[offset + 2] = bb * 255;
    return luma(rr, gg, bb);
  };
}
