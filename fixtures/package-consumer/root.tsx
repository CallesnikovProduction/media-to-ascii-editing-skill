import {CanvasImage, type EffectDescriptor} from 'remotion';
import {asciiEffect, AsciiImage, AsciiVideo, type AsciiImageProps, type AsciiOptions} from 'remotion-ascii';

const options: AsciiOptions = {columns: 4, intensity: 0.5};
const image: AsciiImageProps = {...options, src: 'not-loaded.png'};
const effect: EffectDescriptor = asciiEffect(options);
const elements = [
  <AsciiImage {...image} />,
  <AsciiVideo src="not-loaded.mp4" trimBefore={2} />,
  <CanvasImage src={image.src} effects={[effect]} />,
];

if (elements[0].type !== AsciiImage || elements[1].type !== AsciiVideo || !effect.effectKey) {
  throw new Error('Root package runtime exports do not match the consumer contract.');
}

export function rejectInvalidProps() {
  // @ts-expect-error The image URL must be a string.
  return <AsciiImage src={123} />;
}
