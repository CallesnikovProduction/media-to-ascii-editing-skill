# Architecture decision: one frame in, one frame out

- **Timeline:** Remotion owns media acquisition, Sequence time, trim, playback rate and seeking. The package wraps the native media and image components and applies a Canvas effect; it does not start another decoder, animation clock or frame loop.
- **Core:** a synchronous conversion of RGBA plus explicit settings into a typed glyph grid. This entry point has no React, Remotion or canvas imports. Color and glyph density are computed separately.
- **Draw:** Canvas 2D measures the selected monospaced font and draws the grid plus optional glyph glow. Canvas is the only raster back end. Do not route thousands of cells through React.
- **Transitions:** animate control props from composition time. Original-to-ASCII intensity is a single blend with exact endpoints, not a new transition engine. Change columns separately for a stepped coarse-to-fine reveal.
- **Distribution:** ESM and TypeScript declarations; React and pinned same-version Remotion peers. The checked-in lockfile reproduces standalone defaults. Neither Java, Python, FFmpeg nor a proprietary service is required by the library.
- **Accredited Media:** consume the package like any other Remotion dependency. The production project owns media assets, frame cue timing and final deliverables; this library does not import production internals. A non-React adapter can consume the pure grid only if a concrete project needs it.

Provenance and ideas examined are recorded in [provenance.md](provenance.md). Spatial masks, seeded per-cell dissolution and displacement remain possible follow-ups; GPU/atlas paths and a plugin system are out of scope until measurements or concrete compositions justify them.
