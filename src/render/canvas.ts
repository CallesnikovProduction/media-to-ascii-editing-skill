import {calculateAsciiGridSize, DEFAULT_GLYPH_ASPECT, rgbaToAscii, type AsciiGrid} from '../core/index.js';
import type {AsciiOptions} from './options.js';

const METRIC_SIZE = 100;

type GlyphMetrics = {
  readonly family: string;
  readonly advance: number;
  readonly ascent: number;
  readonly descent: number;
};

type CanvasState = {
  readonly output: CanvasRenderingContext2D;
  readonly sampling: CanvasRenderingContext2D;
  glyphLayer: CanvasRenderingContext2D | null;
  metrics: GlyphMetrics | null;
};

function context2d(canvas: HTMLCanvasElement, readback = false): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', {alpha: true, willReadFrequently: readback});
  if (!ctx) throw new Error('ASCII requires a Canvas 2D context.');
  return ctx;
}

export function createCanvasState(target: HTMLCanvasElement): CanvasState {
  const canvas = target.ownerDocument.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  return {
    output: context2d(target),
    sampling: context2d(canvas, true),
    glyphLayer: null,
    metrics: null,
  };
}

export function disposeCanvasState(state: CanvasState): void {
  state.sampling.canvas.width = 0;
  state.sampling.canvas.height = 0;
  if (state.glyphLayer) {
    state.glyphLayer.canvas.width = 0;
    state.glyphLayer.canvas.height = 0;
    state.glyphLayer = null;
  }
  state.metrics = null;
}

function getMetrics(state: CanvasState, family: string): GlyphMetrics {
  // Font faces are loaded before effect use and stable for this state's lifetime.
  if (state.metrics?.family === family) return state.metrics;
  const ctx = state.sampling;
  const font = `${METRIC_SIZE}px ${family}`;
  ctx.font = `${METRIC_SIZE}px monospace`;
  ctx.font = font;
  if (ctx.font === `${METRIC_SIZE}px monospace` && family !== 'monospace') {
    // Assign from a different baseline to distinguish rejection from normalization.
    ctx.font = `${METRIC_SIZE}px serif`;
    ctx.font = font;
    if (ctx.font === `${METRIC_SIZE}px serif` && family !== 'serif') {
      throw new TypeError('fontFamily is not a valid CSS font family list.');
    }
  }
  ctx.textBaseline = 'alphabetic';
  const metric = ctx.measureText('M');
  const advance = metric.width > 0 ? metric.width : METRIC_SIZE * DEFAULT_GLYPH_ASPECT;
  const ascent = metric.fontBoundingBoxAscent || METRIC_SIZE * 0.8;
  const descent = metric.fontBoundingBoxDescent ?? METRIC_SIZE * 0.2;
  state.metrics = {family, advance, ascent, descent};
  return state.metrics;
}

function setInk(ctx: CanvasRenderingContext2D, ink: string): void {
  ctx.fillStyle = '#000000';
  ctx.fillStyle = ink;
  if (ctx.fillStyle === '#000000') {
    ctx.fillStyle = '#ffffff';
    ctx.fillStyle = ink;
    if (ctx.fillStyle === '#ffffff') {
      throw new TypeError('ink is not a valid Canvas CSS color.');
    }
  }
}

function drawGlyphs(
  ctx: CanvasRenderingContext2D,
  grid: AsciiGrid,
  width: number,
  height: number,
  metric: GlyphMetrics,
  {ink, colorMode, glow}: Required<AsciiOptions>,
): void {
  const cellWidth = width / grid.columns;
  const cellHeight = height / grid.rows;
  const scale = Math.min(cellWidth / metric.advance, cellHeight / (metric.ascent + metric.descent));
  ctx.font = `${METRIC_SIZE * scale}px ${metric.family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const baselineOffset = (metric.ascent - metric.descent) * scale / 2;

  if (colorMode === 'monochrome') {
    setInk(ctx, ink);
    if (glow > 0) ctx.shadowColor = ink;
  }
  if (glow > 0) ctx.shadowBlur = Math.min(30, glow * cellHeight);

  let previousRgb = -1;
  for (let row = 0, cell = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++, cell++) {
      const at = cell * 4;
      const alpha = grid.rgba[at + 3]!;
      if (alpha === 0) continue;
      const glyph = grid.glyphs[grid.glyphIndices[cell]!]!;
      if (glyph === ' ') continue;
      if (colorMode === 'original') {
        const red = grid.rgba[at]!;
        const green = grid.rgba[at + 1]!;
        const blue = grid.rgba[at + 2]!;
        const rgb = (red << 16) | (green << 8) | blue;
        if (rgb !== previousRgb) {
          const color = `rgb(${red}, ${green}, ${blue})`;
          ctx.fillStyle = color;
          if (glow > 0) ctx.shadowColor = color;
          previousRgb = rgb;
        }
      }
      ctx.globalAlpha = alpha / 255;
      ctx.fillText(glyph, (column + 0.5) * cellWidth, (row + 0.5) * cellHeight + baselineOffset, cellWidth);
    }
  }
}

function resetForFrame(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.filter = 'none';
  ctx.clearRect(0, 0, width, height);
}

/** Native effect passes distinct source and target canvases. All draws are synchronous. */
export function paintAscii(
  state: CanvasState,
  source: CanvasImageSource,
  width: number,
  height: number,
  options: Required<AsciiOptions>,
): void {
  const {output, sampling} = state;
  const {intensity} = options;
  output.save();
  try {
    resetForFrame(output, width, height);
    if (intensity === 0) {
      output.drawImage(source, 0, 0, width, height);
      return;
    }
    const metric = getMetrics(state, options.fontFamily);
    const {columns, rows} = calculateAsciiGridSize(width, height, {
      columns: options.columns, glyphAspect: metric.advance / (metric.ascent + metric.descent),
    });

    // Read back only one pixel per glyph; downsampling and alpha filtering stay in Canvas.
    if (sampling.canvas.width !== columns) sampling.canvas.width = columns;
    if (sampling.canvas.height !== rows) sampling.canvas.height = rows;
    sampling.clearRect(0, 0, columns, rows);
    sampling.imageSmoothingEnabled = true;
    sampling.imageSmoothingQuality = 'high';
    sampling.drawImage(source, 0, 0, columns, rows);
    let pixels: Uint8ClampedArray;
    try {
      pixels = sampling.getImageData(0, 0, columns, rows).data;
    } catch (cause) {
      // Clearing pixels does not untaint a Canvas. Reset its bitmap before the next frame.
      sampling.canvas.width = 0;
      throw new Error('ASCII could not read source pixels. Use a same-origin or CORS-enabled asset.', {cause});
    }
    const grid = rgbaToAscii({width: columns, height: rows, data: pixels}, {...options, columns, rows});

    if (intensity === 1) {
      drawGlyphs(output, grid, width, height, metric, options);
      return;
    }

    // Render a complete ASCII layer before the mix so overlaps/glow are weighted once.
    const glyphLayer = state.glyphLayer ??= context2d(output.canvas.ownerDocument.createElement('canvas'));
    if (glyphLayer.canvas.width !== width) glyphLayer.canvas.width = width;
    if (glyphLayer.canvas.height !== height) glyphLayer.canvas.height = height;
    resetForFrame(glyphLayer, width, height);
    drawGlyphs(glyphLayer, grid, width, height, metric, options);

    // Weighted premultiplied sum, not source-over of two already faded layers.
    output.globalAlpha = 1 - intensity;
    output.drawImage(source, 0, 0, width, height);
    output.globalCompositeOperation = 'lighter';
    output.globalAlpha = intensity;
    output.drawImage(glyphLayer.canvas, 0, 0, width, height);
  } finally {
    output.restore();
  }
}
