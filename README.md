# Remotion ASCII

Turn a photo or a clip into animated typography. Remotion drives the timeline; the effect turns each decoded frame into a grid of glyphs. Blend the original into ASCII, step the resolution on a beat, or compare monochrome ink and sampled source color without switching effects.

## Try it locally

Node.js 22.13+ and npm. Clone the repository, switch to `rebuild/remotion-ascii`, then run:

```bash
npm ci
npm run studio
```

- **TwoInks** is ready to preview with the checked-in original SVG. It compares both color modes on the same frame and grid.
- **SignalLock** is a video transition. Put a clip at least five seconds long in `public/local/footage.mp4` and set the Studio prop `videoPath` to `local/footage.mp4`. Local footage is ignored by Git. The demo is silent.

Studio is an interactive preview. This branch does not publish to npm or make media exports. To use the package in another project, run `npm run build && npm pack` and install the resulting `.tgz` in an ESM Remotion project. Match `remotion`, `@remotion/media`, and your other Remotion packages at **4.0.551**; the React peer is 19.x.

## Compose an effect

```tsx
import {interpolate, staticFile, useCurrentFrame} from 'remotion';
import {AsciiVideo} from 'remotion-ascii';

export const Signal = () => {
  const frame = useCurrentFrame();
  const intensity = interpolate(frame, [12, 42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AsciiVideo
      src={staticFile('clip.mp4')}
      columns={frame < 35 ? 64 : 112}
      charset=" .:-=+*#%@"
      colorMode="original"
      contrast={1.12}
      glow={0.2}
      intensity={intensity}
    />
  );
};
```

Use `AsciiImage` for static input. `columns` is a whole number (1–512, default 96); rows come from image and glyph proportions and total cells are bounded. The palette is ordered from dark to bright; keep the leading blank when you want the darkest cells empty. Prefer single, monospaced glyphs; do not count emoji sequences or combining marks as one cell. `colorMode="original"` uses the sampled RGB after tone controls, not the original raster. `colorMode="monochrome"` uses a single `ink` color. Brightness, contrast, saturation and gamma default to 1; gamma above 1 lifts midtones, saturation 0 removes color. `glow` and `intensity` are in the 0–1 range. `intensity={0}` is the unmodified native frame and `intensity={1}` only draws ASCII.

Video defaults to muted. Use Remotion sequences for timeline offsets. For source timing, set `trimBefore`, either `trimAfter` or `durationInFrames`, and `playbackRate` as needed. Both components accept `fit` (`contain` by default, or `cover`), `fontFamily`, `className` and `style`. For audio-driven editing, drive props with measured beat frames or a supplied envelope aligned to the same timeline; there is no audio detector or second clock. [Companion Agent Skill](skills/remotion-ascii/SKILL.md) · [Recipes](skills/remotion-ascii/references/recipes.md).

### Use the core without Remotion

`remotion-ascii/core` exports `rgbaToAscii({width, height, data}, options)` for straight-alpha, row-major RGBA bytes, plus `calculateAsciiGridSize`. The result provides dimensions, the glyph palette, typed glyph indices, and sampled cell RGBA. The entry does not load React, Remotion or Canvas.

### Media constraints

The adapter uses the native Remotion image/video pipelines. Unsupported decoding is not silently handled by showing raw video. Prefer local `staticFile()` sources, and validate any remote media for decoding and origin rules. Use the same monospaced font and browser when comparing pixel output; custom fonts should be loaded before playback. The deterministic core does not imply cross-platform canvas pixel equality. Viewport and codec behavior, visual approval and export parity require separate checks.

## Verify and integrate

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm pack --dry-run
```

Accredited Media can install this like any other Remotion dependency; production assets, timing and exports stay with the host project. See the [architecture decision](docs/architecture.md), [source provenance](docs/provenance.md) [verification and timings](docs/verification.md), and [NOTICE](NOTICE). This implementation is MIT; [Remotion's own license](https://www.remotion.dev/docs/license) applies separately.
