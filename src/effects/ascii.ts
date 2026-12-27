import {createEffect} from 'remotion';
import {createCanvasState, disposeCanvasState, paintAscii} from '../render/canvas.js';
import {resolveAsciiOptions, type AsciiOptions} from '../render/options.js';

const makeAsciiEffect = createEffect<Required<AsciiOptions>, ReturnType<typeof createCanvasState>>({
  type: 'remotion-ascii.glyph-grid',
  label: 'ASCII Glyph Grid',
  documentationLink: null,
  backend: '2d',
  calculateKey: (options) => JSON.stringify(options),
  setup: createCanvasState,
  apply: ({source, state, width, height, params}) => paintAscii(state, source, width, height, params),
  cleanup: disposeCanvasState,
  schema: {},
  validateParams: () => undefined,
});

export function asciiEffect(options: AsciiOptions = {}) {
  return makeAsciiEffect(resolveAsciiOptions(options));
}
