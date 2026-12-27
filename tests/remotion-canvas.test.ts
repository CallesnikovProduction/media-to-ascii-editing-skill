import {describe, expect, it} from 'vitest';
import {createCanvasState, disposeCanvasState, paintAscii} from '../src/render/canvas.js';
import {resolveAsciiOptions} from '../src/render/options.js';

function fakeCanvasFixture() {
  const calls: Array<{
    canvas: number;
    name: 'clear' | 'draw' | 'sample' | 'text';
    args: unknown[];
    alpha?: number;
    composite?: string;
    blur?: number;
    shadowOffsets?: [number, number];
  }> = [];
  const dimensions: Array<{width: number; height: number}> = [];
  const measuredFonts: string[] = [];
  let sampled = new Uint8ClampedArray([255, 0, 0, 128, 0, 0, 255, 0]);
  const source = {frame: 'clean source'} as unknown as CanvasImageSource;
  const taintedSource = {frame: 'tainted source'} as unknown as CanvasImageSource;
  const ownerDocument = {createElement: () => makeCanvas()};
  function makeCanvas(): HTMLCanvasElement {
    const canvasIndex = dimensions.length;
    let width = 100;
    let height = 100;
    let tainted = false;
    const canvas = {
      ownerDocument,
      getContext: () => context,
      get width() {return width;},
      set width(value: number) {width = value; tainted = false;},
      get height() {return height;},
      set height(value: number) {height = value; tainted = false;},
    };
    dimensions.push(canvas);
    let savedOffsets: [number, number] = [0, 0];
    const context = {
      canvas,
      font: '10px sans-serif',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      save: () => {savedOffsets = [context.shadowOffsetX, context.shadowOffsetY];},
      restore: () => {[context.shadowOffsetX, context.shadowOffsetY] = savedOffsets;},
      resetTransform: () => undefined,
      measureText: () => {
        measuredFonts.push(context.font);
        return {width: 50, fontBoundingBoxAscent: 80, fontBoundingBoxDescent: 20};
      },
      getImageData: (...args: unknown[]) => {
        calls.push({canvas: canvasIndex, name: 'sample', args});
        if (tainted) throw new DOMException('tainted input', 'SecurityError');
        return {data: sampled};
      },
      clearRect: (...args: unknown[]) => {
        calls.push({canvas: canvasIndex, name: 'clear', args});
      },
      drawImage: (...args: unknown[]) => {
        if (args[0] === taintedSource) tainted = true;
        calls.push({canvas: canvasIndex, name: 'draw', args,
          alpha: context.globalAlpha, composite: context.globalCompositeOperation,
        });
      },
      fillText: (...args: unknown[]) => {
        calls.push({canvas: canvasIndex, name: 'text', args,
          alpha: context.globalAlpha, blur: context.shadowBlur,
          shadowOffsets: [context.shadowOffsetX, context.shadowOffsetY],
        });
      },
    };
    return canvas as unknown as HTMLCanvasElement;
  }
  const state = createCanvasState(makeCanvas());
  return {
    calls, dimensions, measuredFonts, source, taintedSource, state,
    replacePixels: (data: number[]) => {sampled = new Uint8ClampedArray(data);},
  };
}

describe('Canvas painting contract with a non-rasterizing in-memory double', () => {
  const options = (intensity: number) => resolveAsciiOptions({
    columns: 2, charset: '@', intensity, glow: 0.2, colorMode: 'monochrome', ink: '#80ffca',
  });

  it('draws just the source without sampling or glow at zero intensity', () => {
    const {calls, source, state} = fakeCanvasFixture();
    paintAscii(state, source, 100, 100, options(0));
    expect(calls).toEqual([
      {canvas: 0, name: 'clear', args: [0, 0, 100, 100]},
      {canvas: 0, name: 'draw', args: [source, 0, 0, 100, 100], alpha: 1, composite: 'source-over'},
    ]);
  });

  it('at full ASCII reads only a grid-sized buffer and skips transparent cells', () => {
    const {calls, source, state} = fakeCanvasFixture();
    paintAscii(state, source, 100, 100, options(1));
    expect(calls.find(({name}) => name === 'sample')).toMatchObject({args: [0, 0, 2, 1]});
    expect(calls.filter(({canvas, name}) => canvas === 0 && name === 'draw')).toHaveLength(0);
    expect(calls.filter(({name}) => name === 'text')).toEqual([
      {canvas: 0, name: 'text', args: ['@', 25, 80, 50], alpha: 128 / 255, blur: 20, shadowOffsets: [0, 0]},
    ]);
  });

  it('draws glow without inheriting current shadow offsets and restores the target offsets', () => {
    const {calls, source, state} = fakeCanvasFixture();
    state.output.shadowOffsetX = 12;
    state.output.shadowOffsetY = -7;

    paintAscii(state, source, 100, 100, options(1));
    expect(calls.find(({name}) => name === 'text')).toMatchObject({blur: 20, shadowOffsets: [0, 0]});
    expect([state.output.shadowOffsetX, state.output.shadowOffsetY]).toEqual([12, -7]);
  });

  it('reuses the measurement for a stable font family and remeasures when the family changes', () => {
    const {measuredFonts, source, state} = fakeCanvasFixture();

    paintAscii(state, source, 100, 100, options(0));
    expect(measuredFonts).toEqual([]);
    paintAscii(state, source, 100, 100, options(1));
    paintAscii(state, source, 100, 100, options(0.25));
    paintAscii(state, source, 100, 100, {...options(1), fontFamily: 'Palette Mono, monospace'});
    paintAscii(state, source, 100, 100, options(1));
    expect(measuredFonts).toEqual(['100px monospace', '100px Palette Mono, monospace', '100px monospace']);
  });

  it('does not paint literal spaces in a blank ramp', () => {
    const {calls, source, state} = fakeCanvasFixture();

    paintAscii(state, source, 100, 100, {...options(1), charset: '  '});
    expect(calls.filter(({canvas, name}) => canvas === 0 && name !== 'clear')).toHaveLength(0);
  });

  it('composites independently computed frames once with explicit premultiplied weights', () => {
    const {calls, dimensions, replacePixels, source, state} = fakeCanvasFixture();
    paintAscii(state, source, 100, 100, options(0.25));
    const outputDraws = calls.filter(({canvas, name}) => canvas === 0 && name === 'draw');
    expect(outputDraws).toMatchObject([
      {args: [source, 0, 0, 100, 100], alpha: 0.75, composite: 'source-over'},
      {alpha: 0.25, composite: 'lighter'},
    ]);
    expect(calls.find(({name}) => name === 'text')).toMatchObject({canvas: 2, alpha: 128 / 255});
    calls.length = 0;
    replacePixels([0, 0, 0, 0, 0, 0, 255, 255]);
    paintAscii(state, source, 100, 100, options(0.25));
    expect(calls.filter(({name}) => name === 'text')).toMatchObject([{args: ['@', 75, 80, 50], alpha: 1}]);
    expect(dimensions).toHaveLength(3);
    disposeCanvasState(state);
    expect(dimensions.map(({width, height}) => [width, height])).toEqual([[100, 100], [0, 0], [0, 0]]);
  });

  it('replays the same drawing commands out of order across density and blend changes', () => {
    const {calls, dimensions, replacePixels, source, state} = fakeCanvasFixture();
    const frames = [
      {settings: options(0), pixels: [0, 0, 0, 0]},
      {settings: {...options(0.4), columns: 1, glow: 0}, pixels: [0, 128, 64, 255]},
      {settings: options(1), pixels: [255, 0, 0, 64, 0, 255, 128, 200]},
      {settings: options(0.8), pixels: [255, 128, 0, 0, 0, 64, 255, 255]},
    ];
    const at = (index: number) => {
      const {settings, pixels} = frames[index]!;
      calls.length = 0;
      replacePixels(pixels);
      paintAscii(state, source, 100, 100, settings);
      return calls.slice();
    };

    const inOrder = frames.map((_, index) => at(index));
    for (const index of [3, 1, 0, 2, 1, 3]) {
      expect(at(index)).toEqual(inOrder[index]);
    }
    expect(dimensions).toHaveLength(3);
  });

  it('reports forbidden readback and recovers when the next source at the same grid size is clean', () => {
    const {calls, source, taintedSource, state} = fakeCanvasFixture();
    expect(() => paintAscii(state, taintedSource, 100, 100, options(1))).toThrow(/CORS-enabled asset/);
    expect(calls.filter(({canvas, name}) => canvas === 0 && name === 'draw')).toHaveLength(0);
    expect(() => paintAscii(state, source, 100, 100, options(1))).not.toThrow();
    expect(calls.filter(({canvas, name}) => canvas === 0 && name === 'text')).toHaveLength(1);
  });
});
