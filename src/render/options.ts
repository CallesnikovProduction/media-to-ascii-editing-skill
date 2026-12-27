import {resolveColorOptions, type AsciiColorOptions} from '../core/color.js';
import {calculateAsciiGridSize, DEFAULT_CHARSET, DEFAULT_COLUMNS, parseCharset} from '../core/grid.js';

export type AsciiColorMode = 'original' | 'monochrome';

export interface AsciiOptions extends AsciiColorOptions {
  /** Integer glyph columns; defaults to 96. Rows follow the measured font and aspect. */
  readonly columns?: number;
  /** One code point per entry, ordered darkest to brightest; literal spaces and duplicates are significant. */
  readonly charset?: string;
  readonly colorMode?: AsciiColorMode;
  /** CSS ink color for monochrome output. Defaults to white. */
  readonly ink?: string;
  /** CSS font family list. Preload custom fonts before mounting; prefer a monospace face covering the palette. */
  readonly fontFamily?: string;
  /** Glyph-only bloom strength, from 0 to 1. */
  readonly glow?: number;
  /** Original/ASCII crossfade: 0 is original footage, 1 is only ASCII. */
  readonly intensity?: number;
}

function unit(name: string, value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${name} must be between 0 and 1.`);
  }
  return value;
}

export function resolveAsciiOptions({
  columns = DEFAULT_COLUMNS,
  charset = DEFAULT_CHARSET,
  colorMode = 'original',
  ink = '#ffffff',
  fontFamily = 'monospace',
  glow = 0,
  intensity = 1,
  ...color
}: AsciiOptions): Required<AsciiOptions> {
  calculateAsciiGridSize(1, 1, {columns, rows: 1});
  parseCharset(charset);
  if (colorMode !== 'original' && colorMode !== 'monochrome') {
    throw new TypeError('colorMode must be original or monochrome.');
  }
  if (typeof ink !== 'string' || ink.trim() === '') {
    throw new TypeError('ink must be a non-empty CSS color.');
  }
  if (typeof fontFamily !== 'string' || fontFamily.trim() === '') {
    throw new TypeError('fontFamily must be a non-empty CSS font family.');
  }
  return {
    columns, charset, colorMode, ink, fontFamily,
    glow: unit('glow', glow),
    intensity: unit('intensity', intensity),
    ...resolveColorOptions(color),
  };
}
