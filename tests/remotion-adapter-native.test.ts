import {createEffect, Internals, type EffectDescriptor} from 'remotion';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {asciiEffect} from '../src/index.js';

afterEach(() => vi.unstubAllGlobals());

// Real Remotion runner, but only Canvas calls are recorded: no DOM, pixels, or media decoder.
function chainFixture() {
  const canvases: HTMLCanvasElement[] = [];
  const draws = vi.fn<(target: HTMLCanvasElement, source: CanvasImageSource, alpha: number) => void>();
  const texts = vi.fn<(target: HTMLCanvasElement, glyph: string, blur: number) => void>();
  const measureText = vi.fn(() => ({width: 50, fontBoundingBoxAscent: 80, fontBoundingBoxDescent: 20}));
  const ownerDocument = {createElement: () => createCanvas()};
  function createCanvas(): HTMLCanvasElement {
    const canvas = {width: 0, height: 0, ownerDocument, getContext: () => context} as unknown as HTMLCanvasElement;
    const context = {
      canvas,
      globalAlpha: 1,
      shadowBlur: 0,
      save: () => undefined,
      restore: () => undefined,
      resetTransform: () => undefined,
      clearRect: () => undefined,
      measureText,
      getImageData: () => ({data: new Uint8ClampedArray([255, 255, 255, 255])}),
      drawImage: (source: CanvasImageSource) => draws(canvas, source, context.globalAlpha),
      fillText: (glyph: string) => texts(canvas, glyph, context.shadowBlur),
    };
    canvases.push(canvas);
    return canvas;
  }

  vi.stubGlobal('document', ownerDocument);
  const width = 12;
  const height = 12;
  const source = createCanvas();
  const output = createCanvas();
  source.width = output.width = width;
  source.height = output.height = height;
  const state = Internals.createEffectChainState(width, height);
  const run = (...effects: EffectDescriptor[]) => Internals.runEffectChain({
    state, source, output, width, height,
    // Convert public descriptors to the prepared stack normally supplied by Remotion's hook.
    effects: effects.map((effect) => ({...effect, memoized: true})),
  });
  return {canvases, draws, texts, measureText, source, output, run, cleanup: () => Internals.cleanupEffectChainState(state)};
}

describe('Pinned native Remotion effect chain with a non-rasterizing Canvas double', () => {
  it('uses current animated params and retains the sampling canvas, glyph layer and font metrics', async () => {
    const fixture = chainFixture();
    const {canvases, draws, texts, measureText, source, run, cleanup} = fixture;
    const options = {columns: 1, charset: '@'} as const;
    const first = asciiEffect({...options, intensity: 0.25});
    const second = asciiEffect({...options, intensity: 0.75, glow: 0.5});
    expect(first.definition).toBe(second.definition);
    expect(first.effectKey).not.toBe(second.effectKey);

    try {
      expect(await run(first)).toBe(true);
      const [, , target, sampling, glyphLayer] = canvases;
      expect(canvases).toHaveLength(5);
      expect(draws).toHaveBeenCalledWith(target, source, 0.75);
      expect(texts).toHaveBeenCalledWith(glyphLayer, '@', 0);

      draws.mockClear();
      texts.mockClear();
      expect(await run(second)).toBe(true);
      expect(canvases).toHaveLength(5);
      expect(measureText).toHaveBeenCalledTimes(1);
      expect(draws).toHaveBeenCalledWith(target, source, 0.25);
      expect(draws).toHaveBeenCalledWith(target, glyphLayer, 0.75);
      expect(texts).toHaveBeenCalledWith(glyphLayer, '@', 6);

      // Removing the effect retires its setup, while the chain's pooled target still lives.
      expect(await run()).toBe(true);
      expect(sampling).toMatchObject({width: 0, height: 0});
      expect(glyphLayer).toMatchObject({width: 0, height: 0});
      expect(target).toMatchObject({width: 12, height: 12});
    } finally {
      cleanup();
    }
  });

  it('chains ASCII with other native 2D effects in array order', async () => {
    const {draws, source, output, run, cleanup} = chainFixture();
    const pass = createEffect<{name: string}, null>({
      type: 'test.copy', label: 'Test copy', documentationLink: null, backend: '2d', schema: {},
      validateParams: () => undefined,
      calculateKey: ({name}) => name,
      setup: () => null,
      apply: ({source, target, width, height}) => target.getContext('2d')!.drawImage(source, 0, 0, width, height),
      cleanup: () => undefined,
    });
    try {
      expect(await run(pass({name: 'before'}), asciiEffect({columns: 1, charset: '@'}), pass({name: 'after'}))).toBe(true);
      const [[firstTarget], [samplingTarget], [lastTarget, asciiTarget]] = draws.mock.calls;
      expect(firstTarget).not.toBe(asciiTarget);
      expect(samplingTarget).not.toBe(asciiTarget);
      expect(draws.mock.calls).toEqual([
        [firstTarget, source, 1],
        [samplingTarget, firstTarget, 1],
        [lastTarget, asciiTarget, 1],
        [output, lastTarget, 1],
      ]);
    } finally {
      cleanup();
    }
  });
});
