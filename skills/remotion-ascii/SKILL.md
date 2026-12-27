---
name: remotion-ascii
description: Compose frame-driven ASCII typography from still images and video using remotion-ascii in Remotion. Use for tonal glyph conversion, palette and grid design, or an original-to-ASCII transition.
---

# remotion-ascii

Use ASCII when a clear silhouette or a deliberate change in texture serves the shot. If conversion hides a required detail, hold the source longer, simplify it, or use more columns.

- Use `AsciiImage` for stills and `AsciiVideo` for footage. Start with same-origin assets via Remotion's `staticFile()`. Video is muted by default; use a separate Remotion audio layer when timing needs independent control.
- Start with `charset=" .:-=+*#%@"` in dark-to-bright order and about 80–120 columns for a wide shot. Keep the leading space for empty shadows. Use `colorMode="monochrome"` with `ink` for one color, or `colorMode="original"` for sampled color. Wait for a selected custom font before the first ASCII frame.
- Drive `intensity` (0 = source, 1 = ASCII) from the current sequence-local frame with clamped interpolation. Use normal Remotion layers and clipping for selective treatment, or `asciiEffect(...)` in a native media effect chain. Do not add a second clock, frame history or wall-time transitions.
- Verify with type checking and relevant tests. Treat browser media checks and aesthetic approval separately; do not render, capture a screenshot, or export without authorization.

Read [recipes and diagnosis](references/recipes.md) for setup, stepped density, measured audio cues, localized treatment, custom fonts and troubleshooting.
