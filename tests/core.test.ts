import {describe, expect, it} from 'vitest';
import {calculateAsciiGridSize, rgbaToAscii, type RgbaFrame} from '../src/core/index.js';

const makeFrame = (width: number, height: number, data: number[]): RgbaFrame => ({
  width, height, data: new Uint8ClampedArray(data),
});

describe('calculateAsciiGridSize', () => {
  it('accounts for landscape, portrait and measured glyph proportions', () => {
    expect(calculateAsciiGridSize(1920, 1080, {columns: 120, glyphAspect: 0.5})).toEqual({columns: 120, rows: 34});
    expect(calculateAsciiGridSize(1080, 1920, {columns: 90, glyphAspect: 0.5})).toEqual({columns: 90, rows: 80});
    expect(calculateAsciiGridSize(120, 60, {columns: 20, glyphAspect: 0.7})).toEqual({columns: 20, rows: 7});
    expect(calculateAsciiGridSize(120, 1, {columns: 1})).toEqual({columns: 1, rows: 1});
  });

  it('rejects invalid or unreasonably large requests', () => {
    for (const [width, height, columns] of [[0, 1, 1], [1, 1, 0], [1, 1, 1.5], [1, 3, 513], [1, 3000, 512]]) {
      expect(() => calculateAsciiGridSize(width, height, {columns})).toThrow(RangeError);
    }
    expect(() => calculateAsciiGridSize(1, 1, {glyphAspect: 0})).toThrow(/glyphAspect/);
    expect(() => calculateAsciiGridSize(1, 1, {glyphAspect: Infinity})).toThrow(/glyphAspect/);
    expect(calculateAsciiGridSize(1, 1, {columns: 512, rows: 512})).toEqual({columns: 512, rows: 512});
    expect(() => calculateAsciiGridSize(1, 1, {columns: 512, rows: 513})).toThrow(/rows/);
  });
});

describe('rgbaToAscii', () => {
  it('selects glyphs from dark to bright while preserving whitespace and whole code points', () => {
    const source = makeFrame(3, 1, [0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255]);
    const grid = rgbaToAscii(source, {columns: 3, rows: 1, charset: ' .𐑐'});
    expect(grid.glyphs).toEqual([' ', '.', '𐑐']);
    expect(grid.glyphIndices).toEqual(new Uint16Array([0, 1, 2]));
    expect(grid.rgba).toEqual(source.data);
  });

  it('preserves duplicate entries, blank palettes, and experimental Unicode code points without grouping them', () => {
    const source = makeFrame(1, 1, [255, 255, 255, 255]);
    const convert = (charset: string) => rgbaToAscii(source, {columns: 1, rows: 1, charset});

    expect(convert('  ').glyphs).toEqual([' ', ' ']);
    expect(convert('  ').glyphIndices[0]).toBe(1);
    expect(convert(' □界😀🇧🇷\uE000\u00a0').glyphs).toEqual([
      ' ', '□', '界', '😀', '🇧', '🇷', '\uE000', '\u00a0',
    ]);
    const full = convert('😀'.repeat(512));
    expect(full.glyphs).toHaveLength(512);
    expect(full.glyphIndices[0]).toBe(511);
    expect(() => convert('😀'.repeat(513))).toThrow(/charset/);
  });

  it('rejects non-scalar, combining, default-ignorable, formatting and line-break palette entries', () => {
    const source = makeFrame(1, 1, [255, 255, 255, 255]);
    const convert = (charset: string) => rgbaToAscii(source, {columns: 1, rows: 1, charset});

    for (const charset of ['e\u0301', '❤\uFE0F', '👩\u200D💻', 'x\u200B', 'x\u115F',
      'x\u2028', 'x\u2029', 'x\u007F', 'x\uD800', 'x\uDC00']) {
      expect(() => convert(charset)).toThrow(/charset/);
    }
    expect(convert('é').glyphs).toEqual(['é']);
  });

  it('averages premultiplied colors and preserves coverage separately', () => {
    const source = makeFrame(2, 1, [255, 0, 0, 0, 0, 0, 255, 128]);
    const result = rgbaToAscii(source, {columns: 1, rows: 1, charset: ' @'});
    expect([...result.rgba]).toEqual([0, 0, 255, 64]);
    expect([...result.glyphIndices]).toEqual([0]);
    const transparent = rgbaToAscii(makeFrame(1, 1, [255, 255, 255, 0]), {columns: 1});
    expect([...transparent.rgba]).toEqual([0, 0, 0, 0]);
  });

  it('averages opaque samples and repeats an input pixel when the grid upsamples', () => {
    expect([...rgbaToAscii(makeFrame(2, 1, [0, 10, 30, 255, 100, 20, 10, 255]), {
      columns: 1, rows: 1,
    }).rgba]).toEqual([50, 15, 20, 255]);
    const source = makeFrame(1, 1, [110, 90, 75, 128]);
    expect([...rgbaToAscii(source, {columns: 2, rows: 2}).rgba]).toEqual([
      110, 90, 75, 128, 110, 90, 75, 128, 110, 90, 75, 128, 110, 90, 75, 128,
    ]);
  });

  it('uses fixed-pivot contrast, reciprocal gamma, saturation, and brightness', () => {
    const convert = (data: number[], options: Parameters<typeof rgbaToAscii>[1]) =>
      [...rgbaToAscii(makeFrame(1, 1, data), {columns: 1, ...options}).rgba];
    expect(convert([64, 128, 255, 144], {brightness: 2})).toEqual([128, 255, 255, 144]);
    expect(convert([64, 128, 191, 144], {contrast: 0})).toEqual([128, 128, 128, 144]);
    expect(convert([64, 64, 64, 144], {gamma: 2})).toEqual([128, 128, 128, 144]);
    expect(convert([255, 0, 0, 144], {saturation: 0})).toEqual([54, 54, 54, 144]);
  });

  it('does not invent chroma or change a neutral ramp at extreme finite saturation', () => {
    const data = Array.from({length: 256}, (_, value) => [value, value, value, 144]).flat();
    const source = makeFrame(256, 1, data);
    const options = {columns: 256, rows: 1, charset: ' .:-=+*#%@'};
    const neutral = rgbaToAscii(source, options);
    const extreme = rgbaToAscii(source, {...options, saturation: Number.MAX_VALUE});

    expect(extreme.rgba).toEqual(source.data);
    expect(extreme.glyphIndices).toEqual(neutral.glyphIndices);
  });

  it('handles the limiting cases of finite tone parameters without losing black, white, or alpha', () => {
    const source = makeFrame(1, 1, [0, 64, 255, 144]);
    const convert = (tone: Parameters<typeof rgbaToAscii>[1]) =>
      [...rgbaToAscii(source, {columns: 1, rows: 1, ...tone}).rgba];

    expect(convert({gamma: Number.MIN_VALUE})).toEqual([0, 0, 255, 144]);
    expect(convert({gamma: Number.MAX_VALUE})).toEqual([0, 255, 255, 144]);
    expect(convert({brightness: Number.MAX_VALUE})).toEqual([0, 255, 255, 144]);
    expect(convert({contrast: Number.MAX_VALUE})).toEqual([0, 0, 255, 144]);
  });

  it('validates data shape, ramp and numeric inputs before computing a grid', () => {
    expect(() => rgbaToAscii(makeFrame(2, 1, [0, 0, 0, 0]))).toThrow(/RGBA data length/);
    const source = makeFrame(1, 1, [20, 10, 5, 255]);
    for (const charset of ['', ' .\n@', 'x'.repeat(513)]) {
      expect(() => rgbaToAscii(source, {charset})).toThrow(/charset/);
    }
    expect(() => rgbaToAscii(source, {gamma: 0})).toThrow(/gamma/);
    for (const key of ['brightness', 'contrast', 'saturation', 'gamma'] as const) {
      for (const value of [Number.NaN, Infinity, -Infinity]) {
        expect(() => rgbaToAscii(source, {[key]: value})).toThrow(key);
      }
    }
  });

  it('evaluates the same indexed frame identically after reverse and nonsequential access', () => {
    const frames = Array.from({length: 12}, (_, i) => makeFrame(2, 1, [
      i * 13, 255 - i * 20, i * 21, 255, 128, i * 20, 252 - i, i * 19,
    ]));
    const at = (index: number) => rgbaToAscii(frames[index]!, {
      columns: index % 3 + 1, gamma: 1 + index / 20, charset: ' .:-@',
    });
    const forward = frames.map((_, i) => at(i));
    for (const i of [11, 6, 0, 9, 4, 11, 1, 0, 4]) {
      expect(at(i)).toEqual(forward[i]);
    }
  });
});
