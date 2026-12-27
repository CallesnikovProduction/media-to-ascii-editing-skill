import {rgbaToAscii, type AsciiGrid, type RgbaFrame} from 'remotion-ascii/core';

const frame: RgbaFrame = {width: 1, height: 1, data: Uint8Array.of(255, 255, 255, 255)};
const grid: AsciiGrid = rgbaToAscii(frame, {columns: 1, charset: ' @'});
if (grid.glyphs[grid.glyphIndices[0]!] !== '@' || grid.rgba[3] !== 255) {
  throw new Error('Standalone /core returned the wrong glyph or alpha.');
}
