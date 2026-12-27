import {createColorTransform, resolveColorOptions, type AsciiColorOptions} from './color.js';

export const DEFAULT_CHARSET = ' .:-=+*#%@';
export const DEFAULT_COLUMNS = 96;
export const DEFAULT_GLYPH_ASPECT = 0.5;
export const MAX_COLUMNS = 512;
export const MAX_CELLS = 262_144;

/** Straight-alpha, row-major sRGB bytes. No Canvas or DOM objects are required. */
export interface RgbaFrame {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array | Uint8ClampedArray;
}

export interface AsciiGridSize {
  readonly columns: number;
  readonly rows: number;
}

export interface AsciiGrid extends AsciiGridSize {
  /** Glyph order is dark to bright. Entries are individual code points, not grapheme clusters. */
  readonly glyphs: readonly string[];
  /** Row-major indices into glyphs. Fully transparent cells may be ignored. */
  readonly glyphIndices: Uint16Array;
  /** Row-major, processed straight-alpha RGBA (4 bytes per cell). */
  readonly rgba: Uint8ClampedArray;
}

export interface AsciiGridOptions extends AsciiColorOptions {
  readonly columns?: number;
  /** Omit to derive rows from image and glyph aspects. */
  readonly rows?: number;
  /** Glyph advance width divided by font line height. */
  readonly glyphAspect?: number;
  /** Palette ordered dark to bright; duplicates and literal spaces are significant. */
  readonly charset?: string;
}

function positiveInteger(label: string, value: number, maximum = Number.MAX_SAFE_INTEGER): void {
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new RangeError(`${label} must be an integer between 1 and ${maximum}.`);
  }
}

const unsupportedGlyph = /[\p{Cc}\p{Cf}\p{Cs}\p{M}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u;

export function parseCharset(charset: string): string[] {
  if (typeof charset !== 'string') {
    throw new TypeError('charset must be a string.');
  }
  // Check code-unit length first to avoid allocating an unbounded palette.
  if (charset.length > 2 * MAX_COLUMNS) {
    throw new RangeError(`charset must contain 1 to ${MAX_COLUMNS} glyphs.`);
  }
  const glyphs = Array.from(charset);
  positiveInteger('charset length', glyphs.length, MAX_COLUMNS);
  if (unsupportedGlyph.test(charset)) {
    throw new TypeError('charset cannot contain combining marks, control or format characters, line or paragraph separators, default-ignorable characters, or lone surrogates.');
  }
  return glyphs;
}

export function calculateAsciiGridSize(
  width: number,
  height: number,
  {columns = DEFAULT_COLUMNS, rows, glyphAspect = DEFAULT_GLYPH_ASPECT}:
    Pick<AsciiGridOptions, 'columns' | 'rows' | 'glyphAspect'> = {},
): AsciiGridSize {
  positiveInteger('width', width);
  positiveInteger('height', height);
  positiveInteger('columns', columns, MAX_COLUMNS);
  if (!Number.isFinite(glyphAspect) || glyphAspect <= 0) {
    throw new RangeError('glyphAspect must be a positive finite number.');
  }
  const maximumRows = Math.floor(MAX_CELLS / columns);
  const actualRows = rows ?? Math.max(1, Math.round((height / width) * columns * glyphAspect));
  if (!Number.isSafeInteger(actualRows) || actualRows < 1 || actualRows > maximumRows) {
    throw new RangeError(`rows must be an integer between 1 and ${maximumRows}; reduce columns for a very tall source.`);
  }
  return {columns, rows: actualRows};
}

/**
 * Sample integer-partitioned source rectangles; repeat nearest pixels when upsampling.
 * RGB is averaged weighted by source alpha, and cell alpha is averaged independently.
 * Adjust color before mapping sRGB luma to the nearest palette entry.
 */
export function rgbaToAscii(frame: RgbaFrame, options: AsciiGridOptions = {}): AsciiGrid {
  const {width, height, data} = frame;
  const {columns, rows} = calculateAsciiGridSize(width, height, options);
  const expectedBytes = width * height * 4;
  if (!Number.isSafeInteger(expectedBytes) || data.length !== expectedBytes) {
    throw new RangeError('RGBA data length must be exactly width × height × 4.');
  }
  const glyphs = parseCharset(options.charset ?? DEFAULT_CHARSET);
  const transform = createColorTransform(resolveColorOptions(options));
  const glyphIndices = new Uint16Array(columns * rows);
  const rgba = new Uint8ClampedArray(columns * rows * 4);

  for (let row = 0, cell = 0; row < rows; row++) {
    const top = Math.floor((row * height) / rows);
    const bottom = Math.max(top + 1, Math.floor(((row + 1) * height) / rows));
    for (let column = 0; column < columns; column++, cell++) {
      const left = Math.floor((column * width) / columns);
      const right = Math.max(left + 1, Math.floor(((column + 1) * width) / columns));
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left, at = (y * width + left) * 4; x < right; x++, at += 4) {
          const a = data[at + 3]!;
          red += data[at]! * a;
          green += data[at + 1]! * a;
          blue += data[at + 2]! * a;
          alpha += a;
        }
      }

      if (alpha === 0) continue;
      const offset = cell * 4;
      rgba[offset + 3] = alpha / ((bottom - top) * (right - left));
      const luminance = transform(red / alpha, green / alpha, blue / alpha, rgba, offset);
      glyphIndices[cell] = Math.min(glyphs.length - 1, Math.round(luminance * (glyphs.length - 1)));
    }
  }

  return {columns, rows, glyphs, glyphIndices, rgba};
}
