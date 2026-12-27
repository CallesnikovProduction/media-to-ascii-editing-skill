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
  }> = [];
  const dimensions: Array<{width: number; height: number}> = [];
  let sampled = new Uint8ClampedArray([255, 0, 0, 128, 0, 0, 255, 0]);
  let denied = false;
  const ownerDocument = {createElement: () => makeCanvas()};
  function makeCanvas(): HTMLCanvasElement {
    const canvasIndex = dimensions.length;
    const canvas = {width: 100, height: 100, ownerDocument, getContext: () => context};
    dimensions.push(canvas);
    const context = {
      canvas,
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      shadowBlur: 0,
      save: () => undefined,
      restore: () => undefined,
      resetTransform: () => undefined,
      measureText: () => ({width: 50, fontBoundingBoxAscent: 80, fontBoundingBoxDescent: 20}),
      getImageData: (...args: unknown[]) => {
        calls.push({canvas: canvasIndex, name: 'sample', args});
        if (denied) throw new Error('tainted input');
        return {data: sampled};
      },
      clearRect: (...args: unknown[]) => {
        calls.push({canvas: canvasIndex, name: 'clear', args});
      },
      drawImage: (...args: unknown[]) => {
        calls.push({canvas: canvasIndex, name: 'draw', args,
          alpha: context.globalAlpha, composite: context.globalCompositeOperation,
        });
      },
      fillText: (...args: unknown[]) => {
        calls.push({canvas: canvasIndex, name: 'text', args,
          alpha: context.globalAlpha, blur: context.shadowBlur,
        });
      },
    };
    return canvas as unknown as HTMLCanvasElement;
  }
  const state = createCanvasState(makeCanvas());
  const source = {frame: 'source only'} as unknown as CanvasImageSource;
  return {
    calls, dimensions, source, state,
    replacePixels: (data: number[]) => {sampled = new Uint8ClampedArray(data);},
    denyReadback: () => {denied = true;},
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
      {canvas: 0, name: 'text', args: ['@', 25, 80, 50], alpha: 128 / 255, blur: 20},
    ]);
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

  it('reports forbidden pixel readback rather than drawing undecoded footage', () => {
    const {calls, denyReadback, source, state} = fakeCanvasFixture();
    denyReadback();
    expect(() => paintAscii(state, source, 100, 100, options(1))).toThrow(/CORS-enabled asset/);
    expect(calls.filter(({canvas, name}) => canvas === 0 && name === 'draw')).toHaveLength(0);
  });
});
