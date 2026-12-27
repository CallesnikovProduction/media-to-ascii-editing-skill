# Recipes and diagnosis

## Fit the palette to the shot

Use a short ramp such as `" .:+#@"` for a posterized look or a longer ordered ramp for smoother tonal changes. Changing typefaces changes the apparent weight of glyphs; a dense ramp is not interchangeable between fonts. For details lost in shadow, first raise brightness slightly or use gamma to adjust the midtones. Reduce contrast if wide areas collapse to one glyph. Saturation changes colored ink in original mode; choose `ink` to direct a monochrome palette.

## React to a measured cue, not playback time

If a measured peak lands at frame 80 of the composition and a shot starts at frame 30, its cue is frame 50 inside the sequence. Read the local `useCurrentFrame()` in the shot and use an explicit envelope:

```tsx
const frame = useCurrentFrame();
const glow = interpolate(frame, [47, 50, 61], [0.05, 0.4, 0.05], {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
});
```

Pass the result as `glow`. The same pattern can drive `intensity` or another continuous prop. For offset, trimmed, or sped-up audio, map the supplied source cue to the composition before subtracting the shot start. This package does not detect beats or supply an audio analyzer.

## Diagnose in a useful order

| Symptom | First check |
| --- | --- |
| Flat or reversed tone | Confirm the palette starts sparse and ends dense, with its leading space intact. Then revert tonal controls to defaults. |
| Color is distracting | Compare with monochrome at the same grid size. For original color, try lowering saturation rather than dimming the whole image. |
| Letters are hard to read | Lower `columns`, reduce glow, or choose a more decisive contrast between ink and background. |
| Animation changes on seek | Check that every animated prop comes from the current frame and explicit inputs. Check that cue frames are local to the sequence. |
| Preview is slow | Lower `columns` first, then test without glow. A wider and taller grid asks Canvas to paint more glyphs; do not replace it with a DOM node per glyph. |
| Video fails to load | Check the source path, browser format support and, for remote media, CORS. Start with a same-origin local clip to isolate access from processing. |

For a non-visual check, validate the three relevant points in the shot: before the ramp, a frame in the ramp, and after the ramp. Static checks do not establish how a chosen typeface or source reads on screen.
