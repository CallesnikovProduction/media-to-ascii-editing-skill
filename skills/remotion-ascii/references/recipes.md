# Recipes and diagnosis

## Set up the dependency

The skill and runtime are separate. If the host project does not already have `remotion-ascii`, clone the [GitHub repository](https://github.com/CallesnikovProduction/media-to-ascii-editing-skill), run `npm ci && npm pack` in the source checkout, then install the resulting tarball into the host. Match Remotion and `@remotion/media` to 4.0.551. Use root imports for components and the native effect, or `remotion-ascii/core` for RGBA-to-grid work without Remotion.

## Fade in, then change density

Fade `intensity` from 0 to 1 with clamped `interpolate` in the shot. Keep one density across the fade, then switch `columns` from 56 to 108 at a selected local frame for a palpable coarse-to-fine cut. Use a step, not a floating-point interpolation of columns.

Try a short ramp such as `" .:+#@"` for a posterized look, or a longer ordered ramp for smoother tonal changes. For details lost in shadow, first try a small brightness increase or gamma above 1. Compare `colorMode="monochrome"` with an explicit `ink` against `colorMode="original"` at the same density. Lower saturation if the sampled color distracts from the type. Changing the font also changes how light or heavy the ramp reads.

## React to a measured cue, not playback time

If a measured peak lands at frame 80 of the composition and a shot starts at frame 30, its cue is frame 50 inside the sequence. In the shot, use an explicit envelope:

```tsx
import {interpolate, useCurrentFrame} from 'remotion';

function useCueGlow() {
  return interpolate(useCurrentFrame(), [47, 50, 61], [0.05, 0.4, 0.05], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}
```

Call `useCueGlow()` in the shot component and pass the result as `glow`. Map offset, trimmed or sped-up audio cues to composition time before subtracting the shot start. The package does not detect beats.

## Replace just part of a frame

Clip two full-size layers so `fit` and the grid stay fixed. Complementary clips replace the source in the treated area; an ASCII overlay alone would reveal the untreated image through the blank cells.

```tsx
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {AsciiImage} from 'remotion-ascii';

export const SplitPoster = () => {
  const src = staticFile('poster.png');
  return (
    <AbsoluteFill style={{backgroundColor: '#121914'}}>
      <AbsoluteFill style={{clipPath: 'inset(0 50% 0 0)'}}>
        <Img src={src} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{clipPath: 'inset(0 0 0 50%)'}}>
        <AsciiImage src={src} fit="contain" colorMode="monochrome" ink="#b5e2d7" />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
```

For a native `effects` chain, use `CanvasImage` or `Video` directly. Put a tonal effect before `asciiEffect({...})` to change glyph selection; put an effect after it to change the drawn glyph raster. Custom Canvas effects must restore drawing state such as clipping. Check compatibility with the host media path instead of assuming all backends behave alike.

## Load a custom font before first use

The host is responsible for font readiness. For example, load and register a licensed local face in the browser before mounting the ASCII layer:

```ts
import {staticFile} from 'remotion';

export async function loadProjectMono() {
  const face = new FontFace('Project Mono', `url("${staticFile('fonts/project-mono.woff2')}")`);
  document.fonts.add(await face.load());
}
```

Wait for `loadProjectMono()` to succeed, then pass `fontFamily='"Project Mono", monospace'`. For Remotion rendering, also hold the pending render with its font loader or `delayRender`/`continueRender`; a render delay alone does not guarantee that a mounted effect waits to measure. Where font faces are split by Unicode range, load the faces needed for the palette and the measured `M`. If the already measured face changes without changing the family string, remount the layer so it measures again. Verify that the font covers the palette.

## Diagnose in a useful order

| Symptom | First check |
| --- | --- |
| Flat or reversed tone | Verify the ramp starts sparse and ends dense. Revert tone controls to defaults before tuning. |
| Font looks uneven or changes late | Use standalone glyphs and confirm the font loaded before the effect first ran. |
| Animation changes on seek | Confirm every animated prop depends on the current frame and explicit inputs; check sequence-local cue timing. |
| Preview is slow | Lower `columns` before tuning anything else; compare without glow. Canvas work is not measured by the pure core benchmark. |
| Video fails | Try a same-origin local clip first, then check remote access and whether the native media path can decode the source. |

For a non-visual check, inspect frame values before, during and after the transition. Mechanical checks don't establish how a typeface, source or blend reads on screen.
