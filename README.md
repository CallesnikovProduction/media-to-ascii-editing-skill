![media-to-ascii-banner](assets/media-2-ascii-banner.png)

# Remotion ASCII

Turn a photo or a clip into animated typography. Remotion owns the timeline and media decoding; the ASCII effect converts each input frame into a glyph grid. Fade the source into ASCII, step the grid density on a beat, or choose between sampled source color and a single ink.

## Try it locally

Clone the GitHub repository (its default branch is `main`):

```sh
git clone https://github.com/CallesnikovProduction/media-to-ascii-editing-skill.git
cd media-to-ascii-editing-skill
npm ci
npm run studio
```

- **TwoInks** uses the checked-in SVG to compare monochrome and original color on the same frame and grid.
- **SignalLock** is a silent video transition. Put a clip at least five seconds long at `public/local/footage.mp4` and set the Studio prop `videoPath` to `local/footage.mp4`. Git ignores local footage.

## Install in a Remotion project

No npm registry release is currently listed. Build and pack the GitHub checkout, then install the local tarball from your ESM consumer project:

```sh
# In the source checkout (after npm ci); npm pack runs the build.
npm pack

# In your consumer project; use the full path to the generated tarball.
npm install /path/to/remotion-ascii-0.1.0.tgz
```

Use Node.js **22.18+ in the 22 line, or 24+**. Match `remotion`, `@remotion/media`, and other Remotion packages at **4.0.551**. The declared React peer is **19.x**.

If TypeScript reports `TS2834` from `@remotion/media` under NodeNext, see the [declaration caveat](docs/verification.md#reproduce-locally).

### Install the companion Agent Skill

For a project-local Codex skill, copy the whole directory from the checkout, preserving `references/`:

```sh
# From your consumer project:
mkdir -p .agents/skills
cp -R /path/to/media-to-ascii-editing-skill/skills/remotion-ascii .agents/skills/
```

Invoke it with `$remotion-ascii`. Other Agent Skills clients can load the same [skill directory](skills/remotion-ascii/) from their own skill location. Installing the skill does not install the npm dependency. See [Codex skill discovery](https://developers.openai.com/codex/skills) and the [creative recipes](skills/remotion-ascii/references/recipes.md).

## Compose a shot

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

Use `AsciiImage` for stills. `columns` takes an integer from 1 to 512 (default 96); rows derive from the processing raster and font proportions, with a limit of 262,144 cells. `colorMode="original"` uses sampled RGB after tone controls. `colorMode="monochrome"` uses one Canvas CSS `ink` color (white by default); the source still drives glyph selection. Brightness, contrast, saturation and gamma default to 1. Gamma above 1 lifts midtones; saturation 0 removes color. `glow` and `intensity` range from 0 to 1.

At intensity 0 the effect passes through its input, at 1 it draws only ASCII, and in between it blends the two layers in premultiplied alpha. ASCII spaces and fully transparent cells aren't painted, though neighboring glow can extend into them. The effect doesn't add an opaque background. Put a background behind the media in the composition, or set the wrapper's CSS `style.backgroundColor` for presentation; neither is part of the sampled input.

### Media, fonts and layout

- `AsciiVideo` is muted by default. Delay its appearance with a Remotion `Sequence`. Use `trimBefore` to start inside the source and either `trimAfter` (source end) or `durationInFrames` (source length), expressed in composition-FPS frames. Set `playbackRate` separately. Source trim/length is not the same as visible timeline duration at a non-unit rate.
- Both wrappers accept `fit` (`contain` by default, or `cover`), `className` and `style`. Pass fit through `fit`, not `style.objectFit`. The effect processes the image's natural raster or the native video frame raster; CSS resizes or crops that result. `cover` can clip outer glyphs, and a CSS resize does not change the processing grid.
- Use a same-origin `staticFile()` source first. Remote sources must allow cross-origin access and video must decode on the native media path. `AsciiVideo` disallows the fallback that could show video without the effect.
- `charset` is a dark-to-bright ramp of 1–512 Unicode code points. Repeated characters and literal spaces are significant; an all-space ramp deliberately draws nothing. Combining marks, default-ignorable code points (including joiners and variation selectors), controls, format characters, line/paragraph separators and unpaired surrogates are rejected. Standalone emoji and wide glyphs are allowed, but sequences are not grouped into one cell, and coverage and widths depend on the font.
- Use a monospaced `fontFamily`. The renderer caches metrics for the current family string. Load the custom face before first use; remount the media layer if a face changes under the same family name after measurement. See [font readiness](skills/remotion-ascii/references/recipes.md#load-a-custom-font-before-first-use).

### Use a native Remotion effect chain

The wrappers apply only their own ASCII effect. For a chain, pass `asciiEffect(options?)` to the native `effects` prop of `CanvasImage` or `Video` from `@remotion/media`. Its options are the ASCII styling options, not media props such as `src` or `fit`.

```tsx
import {CanvasImage, staticFile, type EffectsProp} from 'remotion';
import {asciiEffect} from 'remotion-ascii';

export const Poster = ({before = []}: {before?: EffectsProp}) => (
  <CanvasImage
    src={staticFile('poster.png')}
    effects={[...before, asciiEffect({columns: 100, colorMode: 'monochrome'})]}
  />
);
```

Effects run in array order. An earlier effect changes what ASCII samples; a later one processes the glyph raster. Custom Canvas effects must restore drawing state, including clipping. The ASCII effect cannot undo a clip another effect leaked onto a pooled canvas. For native video, set `disallowFallbackToOffthreadVideo` and `onError={() => 'fail'}` to keep the wrapper's fail-instead-of-bypass behavior. See [Remotion's native effects](https://www.remotion.dev/docs/effects).

### Use the core without Remotion

```ts
import {rgbaToAscii} from 'remotion-ascii/core';

const grid = rgbaToAscii(
  {width: 2, height: 1, data: new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255])},
  {columns: 2, rows: 1, charset: ' @'},
);
const text = Array.from(grid.glyphIndices, (i) => grid.glyphs[i]).join('');
// " @"
```

The core accepts straight-alpha, row-major sRGB bytes and also exports `calculateAsciiGridSize`. It returns typed glyph indices and sampled cell RGBA without loading React, Remotion or Canvas. The core uses alpha-weighted rectangle sampling (it repeats source pixels when upsampling). The Canvas adapter first resizes via browser interpolation and then converts the grid-sized readback. They do not promise numerical or visual parity.

## Verify and integrate

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm pack --dry-run
```

More cells and glow increase work. Synthetic conversion timings and Canvas operation counts are not video throughput; real decoding, seeking, fonts, preview/export parity and visual quality require separate checks. See [verification](docs/verification.md), [architecture](docs/architecture.md), [source provenance](docs/provenance.md) and [NOTICE](NOTICE).

Accredited Media consumes the package as an ordinary Remotion dependency; production assets, cue timing and exports stay in the host project. This implementation is MIT; [Remotion's own license](https://www.remotion.dev/docs/license) applies separately.
