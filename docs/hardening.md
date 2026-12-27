# Engineering hardening review

Baseline: `main` at `ddcdcf09d055071b9d332eeae64047fc96c98117fd82acc91998551b5ad29aec`, package `remotion-ascii@0.1.0`. Clean install, type check, lint, 18 tests, build and package dry run passed before changes. This is a local patch; no Git index, commits, remote refs, release or legacy checkout are changed.

| Finding | Severity | Evidence and decision | Owner / regression |
| --- | --- | --- | --- |
| Animated effect keys might rebuild Canvas state | Hypothesis rejected | Pinned [effect chain](https://github.com/remotion-dev/remotion/blob/v4.0.551/packages/core/src/effects/run-effect-chain.ts) caches setup by effect implementation and output canvas; [descriptor memoization](https://github.com/remotion-dev/remotion/blob/v4.0.551/packages/core/src/effects/use-memoized-effects.ts) uses the full key to avoid stale params. Size/target changes can still recreate state. Keep full key. | A / native effect chain with simulated Canvas |
| Native ASCII effect unreachable by consumer | P1 capability gap | Export the existing native factory; array order is meaningful (each effect consumes the previous output). No second composition system. | A / exported factory and chained descriptor regression |
| Live timing/decoding not verified | Open release gate | Wrappers delegate to pinned Remotion. Static/native-chain mocks do not establish exact seeking, trim, rate, codec, or export parity. The grid works in source pixels before CSS fit; `cover` may crop glyphs. | A/D / human validation below |
| Same-family font loaded after first measurement | P1 conditional | Measuring early can cache fallback. Keep explicit caller preload contract (no async font work inside synchronous apply); changing the family string measures again, changing a face under the same name requires remounting the corresponding native instance. | B/D / metric reuse and switch test + documentation |
| Invisible/combining palette entries silently counted as cells | P2 correctness | Restrict to supported code points, not whole grapheme clusters or a fixed ASCII range. Preserve intentional blanks, repeats and standalone Unicode. No guarantee of glyph coverage in every font. | B / Unicode and significant spaces tests |
| Finite saturation can tint mathematically neutral gray | P2 correctness | RGB equality plus floating-point luma error gives artificial chroma at extreme saturation. Preserve the gray invariant, retain finite saturation limits and alpha. | B / extreme numerical golden |
| Canvas state/reuse on failures | P2 correctness | Clear inherited shadow offsets for glyph glow, discard a sampling bitmap that cannot be read so an old failed source need not contaminate the next frame. | B / simulated Canvas state/recovery regression |
| Pure and Canvas sampling differ | Documented trade-off | Pure core averages alpha-weighted integer rectangles. Canvas first interpolates to grid size to limit pixel readback. Identical pixels are not promised. | B/D / numerical core tests and sampling docs |
| No automated distribution checks | P2 coverage | Verify install/build/test and packed ESM/TS imports (including pure core without peers/DOM); retain exact tested Remotion pins. | C / local verification and minimal CI definition |
| Declared Node floor is below the locked development dependencies | P2 reproducibility | Official Node 22.13.0 reproduced engine warnings from hashery and hookified, which require 22.18 or newer. Align the supported ranges with the tested LTS lines instead of silently permitting a mismatched install. | C / clean install and checks at the new 22.x floor |
| Release directions stale; timing scope partial | P2 docs | Default branch now contains the MVP. Pack locally; registry name search is not a name reservation. Count or measure only the work that was actually exercised. | C/D / consumer run, benchmark, docs & skill audit |

## Verification at handoff

- 29 tests across five suites; type check, lint, build and package checks passed. The four fix-specific core/Canvas regressions also failed as expected against unmodified baseline code in an isolated control run.
- Node 22.18.0: clean install with engine checks on, type check, lint, all tests, build, regular package dry run and independent ESM/package consumer checks. Node 24.24.0: the same package and tests were verified.
- The new GitHub Actions workflow is provided as source only; it has not run on GitHub. Legacy sources, license, attribution and defaults remain intact. Local changes are unstaged and the remote `main` still points to the baseline.
- The two benchmarking commands in [verification.md](verification.md) isolate synthetic conversion time and count mock Canvas operations; neither measures video throughput.

## Narrow media check for separate approval

Use a local, silent, non-sensitive clip with burned-in frame numbers and clear geometry; use a separate alpha plate if available. In Studio, compare native original and ASCII wrappers, seek in forward and reverse frame order, and use a Sequence with trim plus a fractional playback rate. Check that the same frame numbers return, the grid and geometry agree across revisits, `contain`/`cover` behave as documented, and late media/errors are visible instead of silently bypassing the effect. Repeat with a preloaded custom font. No screenshot or export is needed for this preview check. A short render for preview/export comparison is a separate authorization. Neither check is claimed here.
