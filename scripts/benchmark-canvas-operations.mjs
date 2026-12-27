import {calculateAsciiGridSize} from '../dist/core/index.js';
import {createCanvasState, paintAscii} from '../dist/render/canvas.js';
import {resolveAsciiOptions} from '../dist/render/options.js';

const width = 1920;
const height = 1080;
const columns = 120;
const {rows} = calculateAsciiGridSize(width, height, {columns, glyphAspect: 0.5});
const pixels = new Uint8ClampedArray(columns * rows * 4);
for (let i = 0; i < pixels.length; i += 4) {
  pixels.set([i % 8 ? 16 : 232, 144, 88, 255], i);
}

let counts;
const results = [];
function count(label, action) {
  counts = {canvases: 0, measures: 0, draws: 0, readbacks: 0, bytes: 0, glyphs: 0, inkWrites: 0, glowInkWrites: 0};
  const value = action();
  results.push({label, ...counts});
  return value;
}

// In-memory call counter only: the same prepared pixels are returned on every readback.
const ownerDocument = {createElement: () => {counts.canvases++; return makeCanvas();}};
function makeCanvas() {
  const canvas = {ownerDocument, width: 300, height: 150, getContext: () => ctx};
  const ctx = {
    canvas,
    save() {}, restore() {}, resetTransform() {}, clearRect() {},
    measureText() {
      counts.measures++;
      return {width: 50, fontBoundingBoxAscent: 80, fontBoundingBoxDescent: 20};
    },
    getImageData(_x, _y, sampleWidth, sampleHeight) {
      counts.readbacks++;
      counts.bytes += sampleWidth * sampleHeight * 4;
      return {data: pixels};
    },
    drawImage() {counts.draws++;},
    fillText() {counts.glyphs++;},
    set fillStyle(color) {counts.inkWrites++; this.ink = color;},
    get fillStyle() {return this.ink;},
    set shadowColor(color) {if (color !== 'transparent') counts.glowInkWrites++;},
  };
  return canvas;
}

const state = count('setup', () => createCanvasState(makeCanvas()));
const cases = [
  ['passthrough', {intensity: 0}],
  ['monochrome, cold metrics', {colorMode: 'monochrome'}],
  ['monochrome, warm metrics', {colorMode: 'monochrome'}],
  ['original color, warm metrics', {}],
  ['original + glow, warm metrics', {glow: 0.25}],
  ['intermediate, first layer', {intensity: 0.5}],
  ['intermediate, reused layer', {intensity: 0.75}],
];
for (const [label, options] of cases) {
  count(label, () => paintAscii(state, {}, width, height,
    resolveAsciiOptions({columns, charset: '@', ink: '#eeeeee', ...options})));
}

console.log(`${columns}×${rows} grid, opaque cells and alternating colors. Draws include sampling and output drawImage.`);
console.log('Mock Canvas calls and requested readback bytes only; no timings, rasterization, decoding, media render or encode.');
console.table(results);
