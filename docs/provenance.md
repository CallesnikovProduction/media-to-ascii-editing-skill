# Source and license notes

This is a new TypeScript implementation. The legacy repositories were consulted
for ideas, not used as code or asset sources. The recommendations below describe
the engineering choices; they are not a list of shipped features.

## What was reviewed

- **Media-to-ASCII Translator Fork** at [`0a3f7e6`][fork]: [Russian README][ru],
  [English README][en], [Python converter][media], [inherited V4 player][fork-v4],
  [root MIT license][fork-mit], and [EN][notice-en]/[RU][notice-ru] notices.
- **ASCII Video Player** at [`9e3a02b`][upstream]: [V4][up-v4],
  [V5][up-v5] and [upstream MIT license][up-mit]. The fork's V4 file is
  byte-identical to the [common ancestor's V4 file][ancestor-v4] (blob
  `4c926ea9137604a249882cab7da842cf9aed556a`), not the current upstream V4 file.

## What carries over

| Area | Legacy behavior | Recommendation |
| --- | --- | --- |
| Sampling and geometry | The [fork uses Lanczos][sampling]; [V4 uses OpenCV's default bilinear resize][v4-convert]. Both assume characters twice as tall as they are wide; the fork draws 8×12 cells by default, so the grid is vertically compressed before any final resize. | Separate source size, grid size, and output resolution. Average source area when reducing. With square source pixels, derive rows from `columns × sourceHeight/sourceWidth × cellWidth/cellHeight`. Define fit and transparent-pixel behavior explicitly. |
| Character density and color | The [fork maps encoded RGB luma][sampling] (BT.601-style weights) to a fixed ramp with optional inversion; it keeps sampled RGB separately. Flooring means the brightest glyph appears only at the white endpoint. | Separate density from glyph tint. Use a new ramp and define the luma/color-space convention and quantization endpoints. If using linear-light luminance, choose a perceptual transfer before glyph quantization. |
| Tone and glow | [Tone controls][tone] run brightness, contrast around image mean, saturation, and reciprocal gamma in that order. The defaults boost the signal; repeated 8-bit operations can clip and frame-relative contrast can flicker. [Glow][glow] blends a full-image Gaussian blur into the original. | Use neutral defaults, a defined contrast pivot, and floating-point math until output is quantized. For glow, blur only the glyph layer, keep a sharp foreground and separate radius from strength. |
| Frame processing | The [fork][frames] decodes all frames, then optionally drops frames before conversion, assumes fixed FPS and writes silent MP4. [V4][v4-frames] uses a bounded decoder queue and wall-clock playback. | Let Remotion supply decoded pixels and timing. Evaluate each frame independently, including seeded effects, without terminal, queue, or encoding infrastructure. |

Useful regression fixtures: black and white ramp endpoints; a circle at more
than one cell aspect ratio; known RGB and transparency samples; frame results
compared between sequential and shuffled evaluation.

## Licensing boundary

The fork's MIT grant covers its own layer, not inherited V4, dependencies or
assets. No license file was found at the common ancestor; upstream added its
own MIT license in [`20b23a1`][up-add-mit], now crediting Stepanussaruran and
Nicolas Romero (CoralGamer). The two Python files in the fork even use the
same density-ramp string. Neither the old ramp nor source code, media, or
fonts should be brought into this project. Attribution in [NOTICE](../NOTICE)
records the references without implying copying or endorsement.

[This project's license](../LICENSE) applies to its original code and
documentation. It does not grant rights to Remotion or other third-party
dependencies and assets. Remotion is a [peer dependency][remotion-authoring]
with [its own terms][remotion-license].

[fork]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/commit/0a3f7e63287aaa071f9168c3644485766af6dfdd
[ru]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/README.md
[en]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/README-EN.md
[media]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ascii_media_tools.py
[fork-v4]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ASCII_v4_ultimate.py
[fork-mit]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/LICENSE.md
[notice-en]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/licences/NOTICE-EN.md
[notice-ru]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/licences/NOTICE-RU.md
[upstream]: https://github.com/stepanussaruran/ASCII-Video-Player/commit/9e3a02bd58c34232f281a06fa66abdb7940448fc
[up-v4]: https://github.com/stepanussaruran/ASCII-Video-Player/blob/9e3a02bd58c34232f281a06fa66abdb7940448fc/ASCII_v4_ultimate.py
[up-v5]: https://github.com/stepanussaruran/ASCII-Video-Player/blob/9e3a02bd58c34232f281a06fa66abdb7940448fc/ASCII_v5_official.py
[up-mit]: https://github.com/stepanussaruran/ASCII-Video-Player/blob/9e3a02bd58c34232f281a06fa66abdb7940448fc/LICENSE
[ancestor-v4]: https://github.com/stepanussaruran/ASCII-Video-Player/blob/2209a01b4fa211f32ef045fb7423212b9449ac1d/ASCII_v4_ultimate.py
[up-add-mit]: https://github.com/stepanussaruran/ASCII-Video-Player/commit/20b23a19394cf4a6da6fbc046a855fd539892d2f
[sampling]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ascii_media_tools.py#L73-L136
[tone]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ascii_media_tools.py#L96-L115
[glow]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ascii_media_tools.py#L156-L202
[frames]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ascii_media_tools.py#L305-L435
[v4-convert]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ASCII_v4_ultimate.py#L87-L131
[v4-frames]: https://github.com/CallesnikovProduction/Media-to-ASCII-Translator-Fork/blob/0a3f7e63287aaa071f9168c3644485766af6dfdd/ASCII_v4_ultimate.py#L134-L267
[remotion-authoring]: https://www.remotion.dev/docs/authoring-packages
[remotion-license]: https://www.remotion.dev/docs/license/faq
