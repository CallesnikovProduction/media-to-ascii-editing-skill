# Verification and computational cost

## Reproduce locally

From the repository checkout (the benchmark script is not in the npm tarball):

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm pack --dry-run
node scripts/benchmark.mjs
```

Tests cover hand-calculated grid geometry, color controls, alpha-weighted sampling, palette/code-point mapping, nonsequential frame evaluation, typed-buffer views and ownership. Adapter tests inspect native Remotion element and effect wiring; they do not run a browser decoder. The package was packed and installed into separate ESM consumer fixtures: the root runtime import and JSX declaration check passed with its peers, and `/core` loaded and typechecked without React or DOM types.

## Observed synthetic core timings

One Linux x64 run on Node 24.24.0 / AMD EPYC 9V74, with nine available threads, 30 warmups and 75 timed single calls per row. Each call processes deterministic RGBA, including partial alpha, with non-neutral color controls.

| Input | Grid | Median ms | p95 ms |
| --- | ---: | ---: | ---: |
| Full 1920×1080 RGBA | 80×23 | 8.295 | 11.440 |
| Grid-sized RGBA | 80×23 | 0.179 | 0.436 |
| Full 1920×1080 RGBA | 120×34 | 5.861 | 9.514 |
| Grid-sized RGBA | 120×34 | 0.402 | 0.541 |
| Full 1920×1080 RGBA | 240×68 | 9.003 | 15.718 |
| Grid-sized RGBA | 240×68 | 1.749 | 2.372 |

The grid-sized rows show the cost of core conversion when Canvas has already reduced the source to one pixel per cell. The full-resolution rows include the core's own rectangle sampling. The fixtures are different input sizes, not a comparison of downsampling quality. The script measures neither Canvas readback/resizing nor font metrics, glyph drawing, decoding or encoding. These are not end-to-end frame times or guaranteed throughput.

Real source timing, live seeking, codec and origin handling, custom fonts, native preview/export parity and subjective legibility still require browser/media validation. No composition, still, screenshot or media export is required for the checks above.
