import {createEffect, type EffectDescriptor} from 'remotion';
import {createCanvasState, disposeCanvasState, paintAscii} from '../render/canvas.js';
import {resolveAsciiOptions, type AsciiOptions} from '../render/options.js';

const makeAsciiEffect = createEffect<Required<AsciiOptions>, ReturnType<typeof createCanvasState>>({
  type: 'remotion-ascii.glyph-grid',
  label: 'ASCII Glyph Grid',
  documentationLink: null,
  backend: '2d',
  // Remotion memoizes descriptor params by key, but reuses setup by definition and target.
  calculateKey: (options) => JSON.stringify(options),
  setup: createCanvasState,
  apply: ({source, state, width, height, params}) => paintAscii(state, source, width, height, params),
  cleanup: disposeCanvasState,
  schema: {},
  validateParams: () => undefined,
});

/** Creates a native Remotion effect descriptor for an ordered `effects` array. */
export function asciiEffect(options: AsciiOptions = {}): EffectDescriptor {
  return makeAsciiEffect(resolveAsciiOptions(options));
}
