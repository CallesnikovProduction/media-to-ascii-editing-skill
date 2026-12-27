# Verification and computational cost

## Reproduce locally

Run from a source checkout; the verification and benchmark scripts are not in the tarball.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm pack --dry-run
npm run test:package
node scripts/benchmark.mjs
node scripts/benchmark-canvas-operations.mjs
```

| Evidence | What it checks |
| --- | --- |
| Pure core tests | Grid bounds, numeric tone invariants, alpha-weighted sampling, supported palette entries, buffer ownership and nonsequential frame inputs. |
| Canvas call tests | Intensity endpoints, weighted premultiplied blend calls, sampling recovery, font metric reuse and drawing state. Canvas doubles do not compare raster output. |
| Remotion adapter tests | React element wiring and the pinned native effect runner with non-rasterizing Canvas doubles. They check ordered 2D composition, state reuse through parameter changes and cleanup, not live media. |
| Packed ESM consumer fixtures | Root runtime imports and NodeNext JSX/declaration checks with peers; the `/core` runtime and declarations in a fixture without React, Remotion or DOM types. |

The root TypeScript consumer uses `skipLibCheck` because the pinned `@remotion/media` declarations contain extensionless relative imports under NodeNext. The core fixture checks declarations without that option.

Node 22.18.0 passed an isolated clean install with engine checks enabled, the test suite and both packed consumer fixtures. The CI workflow runs on Node 24; no hosted CI run has been claimed for this local patch.

## Synthetic core timings

Both the historical baseline and the hardening run used Node 24.24.0 on Linux x64 / AMD EPYC 9V74, nine available threads, 30 warmups and 75 timed calls per row. Each call processes deterministic RGBA including partial alpha with non-neutral tone controls. The workloads and reported checksums match. Median timings were higher in the hardening run; these separate runs are not a controlled before/after test and don't isolate a regression or improvement.

| Input | Grid | Baseline median / p95, ms | Hardening median / p95, ms |
| --- | ---: | ---: | ---: |
| Full 1920×1080 RGBA | 80×23 | 8.295 / 11.440 | 10.025 / 16.426 |
| Grid-sized RGBA | 80×23 | 0.179 / 0.436 | 0.211 / 0.354 |
| Full 1920×1080 RGBA | 120×34 | 5.861 / 9.514 | 7.082 / 9.996 |
| Grid-sized RGBA | 120×34 | 0.402 / 0.541 | 0.617 / 1.543 |
| Full 1920×1080 RGBA | 240×68 | 9.003 / 15.718 | 11.213 / 15.272 |
| Grid-sized RGBA | 240×68 | 1.749 / 2.372 | 2.472 / 3.395 |

The full-resolution cases include the core's alpha-weighted rectangle sampling. The grid-sized cases model conversion after the browser already resized and read the source. These are not a comparison of sampling quality and do not include Canvas resizing or readback.

## Simulated Canvas operation counts

The Canvas benchmark uses a non-rasterizing 2D context and synthetic grid pixels. It counts calls and resource creation, including source drawing, readback, font measurement, glyph drawing and changes to ink or glow. It does not measure the actual latency of any of those operations. Treat the counts as a workload comparison, not frame throughput or a reason to change the renderer without real measurements.

With a 120×34 grid, a nonblank palette and opaque cells in alternating colors:

- Intensity 0 issues one `drawImage` with no readback or glyph draw. ASCII processing requests one grid-sized readback (16,320 bytes) and calls `fillText` 4,080 times.
- Warm monochrome uses two ink assignments; alternating original colors cause 4,080. Glow adds 4,080 shadow color assignments in that original-color case.
- The first ASCII frame measures the font once. Blending at intermediate intensity issues three `drawImage` calls (sampling plus two layer draws), creates one glyph canvas on first use, and reuses it on the next frame.

## Still to validate in a browser

Live decoding and codec support, frame-accurate trim and playback rate, seeking, aspect fit, custom font rasterization, CORS failure behavior and preview/export parity need real-media checks. Visual legibility and aesthetic acceptance need human review. See the [proposed validation](hardening.md#narrow-media-check-for-separate-approval). No composition render, still, screenshot or media export is required for the mechanical checks above.
