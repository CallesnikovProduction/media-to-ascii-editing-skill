import {availableParallelism, cpus, release} from 'node:os';
import {performance} from 'node:perf_hooks';
import {calculateAsciiGridSize, rgbaToAscii} from '../dist/core/index.js';

const sourceWidth = 1920;
const sourceHeight = 1080;
const warmups = 30;
const iterations = 75;

function makeFrame(width, height) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data[i] = (x * 7 + y * 3) & 255;
      data[i + 1] = (x * 3 + y * 11) & 255;
      data[i + 2] = (x ^ (y * 13)) & 255;
      data[i + 3] = (x + y) % 11 === 0 ? 96 : 255;
    }
  }
  return {width, height, data};
}

function measure(label, frame, {columns, rows}) {
  const options = {columns, rows, brightness: 1.08, contrast: 1.16, saturation: 1.24, gamma: 1.12};
  for (let i = 0; i < warmups; i++) rgbaToAscii(frame, options);

  const samples = [];
  let checksum = 0;
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    const grid = rgbaToAscii(frame, options);
    samples.push(performance.now() - start);
    // Observe the output without timing a checksum over the entire grid.
    const cell = (i * 97) % (columns * rows);
    checksum += grid.glyphIndices[cell] + grid.rgba[cell * 4 + 3];
  }
  samples.sort((a, b) => a - b);
  return {
    input: label,
    pixels: `${frame.width}×${frame.height}`,
    grid: `${columns}×${rows}`,
    'median ms': Number(samples[(iterations - 1) / 2].toFixed(3)),
    'p95 ms': Number(samples[Math.ceil(iterations * 0.95) - 1].toFixed(3)),
    checksum,
  };
}

const source = makeFrame(sourceWidth, sourceHeight);
const results = [];
for (const columns of [80, 120, 240]) {
  const size = calculateAsciiGridSize(sourceWidth, sourceHeight, {columns});
  results.push(measure('full RGBA', source, size));
  results.push(measure('grid-sized RGBA', makeFrame(size.columns, size.rows), size));
}

console.log(`Node ${process.version}; ${process.platform} ${release()} ${process.arch}; ${cpus()[0]?.model ?? 'unknown CPU'}; ${availableParallelism()} available threads`);
console.log(`${warmups} warmups, ${iterations} individual samples/row. Pure rgbaToAscii only; no frame decode, Canvas resize, glyph drawing, render or encode.`);
console.table(results);
