import {describe, expect, it} from 'vitest';
import {rgbaToAscii} from '../src/core/index.js';

function grayBytes(values: readonly number[]): Uint8Array {
  return Uint8Array.from(values.flatMap((value) => [value, value, value, 255]));
}

const oddFrame = {
  width: 5,
  height: 3,
  data: grayBytes([
    0, 20, 40, 60, 80,
    100, 120, 140, 160, 180,
    200, 220, 240, 250, 254,
  ]),
};

const settings = {columns: 2, rows: 2, charset: 'abcdef'};

describe('RGBA sampling quality gates', () => {
  it('uses every input pixel exactly once in an uneven downsample with row-major output', () => {
    const grid = rgbaToAscii(oddFrame, settings);
    expect(Array.from(grid.rgba)).toEqual(Array.from(grayBytes([10, 60, 160, 204])));
    expect(Array.from(grid.glyphIndices, (index) => grid.glyphs[index])).toEqual(['a', 'b', 'd', 'e']);
  });

  it('reads the typed-array view, not the prefix or suffix of a shared buffer', () => {
    const storage = Uint8Array.of(30, 40, 120, 48, 39, 208, 97, 18);
    const frame = {width: 1, height: 1, data: storage.subarray(2, 6)};

    expect(Array.from(rgbaToAscii(frame, {columns: 1, rows: 1}).rgba)).toEqual([120, 48, 39, 208]);
    expect(Array.from(storage)).toEqual([30, 40, 120, 48, 39, 208, 97, 18]);
  });

  it('allocates caller-owned writable output without mutating input or an earlier result', () => {
    const frame = {width: 1, height: 1, data: Uint8ClampedArray.of(255, 255, 255, 200)};
    const options = {columns: 1, rows: 1, charset: ' x'};
    const first = rgbaToAscii(frame, options);
    const second = rgbaToAscii(frame, options);

    second.rgba.fill(0);
    second.glyphIndices.fill(0);
    expect(Array.from(first.rgba)).toEqual([255, 255, 255, 200]);
    expect(Array.from(first.glyphIndices)).toEqual([1]);
    expect(Array.from(frame.data)).toEqual([255, 255, 255, 200]);
  });
});
