---
name: remotion-ascii
description: Compose frame-driven ASCII typography from still images and video using remotion-ascii in Remotion. Use for tonal glyph conversion, palette and grid design, or an original-to-ASCII transition.
---

# remotion-ascii

Use ASCII when a clear silhouette or a deliberate change in texture serves the shot. If conversion hides a required detail, hold the original longer, simplify the source, or use more columns.

- Use `AsciiImage` for stills and `AsciiVideo` for footage. Resolve repository media with Remotion's `staticFile()`. Video is muted by default; keep sound in a separate Remotion layer when timing needs independent control.
- Start with an ordered dark-to-bright `charset=" .:-=+*#%@"`, including the leading space. Start around 80–120 columns for a wide shot; lower density for visibly distinct glyphs. Use `colorMode="monochrome"` and `ink` for deliberate color direction, or `colorMode="original"` to retain sampled colors.
- Drive `intensity` (0 = source, 1 = ASCII) with `interpolate(useCurrentFrame(), ...)` and clamp both ends. Hold density steady across the blend unless a deliberate change in grid size is part of the shot. Keep glow secondary to glyph legibility.
- Compose with normal Remotion sequences and layers. Use sequence-local frames for shot timing and explicitly map timeline-wide audio cues onto those frames. Do not use CSS transitions, wall time, unseeded randomness, or earlier frames as state.
- Verify by typechecking, running relevant tests, and building. Check frame boundaries and deterministic inputs in code. Treat aesthetic approval separately; do not make a composition render, screenshot, or export without authorization.

Read [recipes and diagnosis](references/recipes.md) when choosing tonal controls, syncing a measured audio cue, or investigating an unreadable or slow result.
