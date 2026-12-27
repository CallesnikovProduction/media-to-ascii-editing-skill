import type {CSSProperties} from 'react';
import {CanvasImage, type PlaybackRate} from 'remotion';
import {Video} from '@remotion/media';
import {asciiEffect} from '../effects/ascii.js';
import type {AsciiOptions} from '../render/options.js';

interface AsciiMediaProps extends AsciiOptions {
  readonly src: string;
  /** Layout fit. Default preserves source proportions without cropping. */
  readonly fit?: 'contain' | 'cover';
  readonly className?: string;
  /** Ordinary Canvas CSS. Use fit instead of style.objectFit. */
  readonly style?: CSSProperties;
}

export type AsciiImageProps = AsciiMediaProps;

export interface AsciiVideoProps extends AsciiMediaProps {
  /** Native source offset in composition-fps frames. */
  readonly trimBefore?: number;
  /** Native source end in composition-fps frames. Prefer durationInFrames for new code. */
  readonly trimAfter?: number;
  /** Native selected source length in composition-fps frames. Shorter limit wins if trimAfter is set too. */
  readonly durationInFrames?: number;
  /** Native playback rate (positive multiplier or local-frame callback). */
  readonly playbackRate?: PlaybackRate;
  /** Defaults to true. */
  readonly muted?: boolean;
}

const effectStyle = (style?: CSSProperties): CSSProperties => ({
  width: '100%',
  height: '100%',
  ...style,
  objectFit: undefined,
});

export function AsciiImage({src, fit = 'contain', className, style, ...options}: AsciiImageProps) {
  return (
    <CanvasImage
      src={src}
      className={className}
      style={{...effectStyle(style), objectFit: fit}}
      pauseWhenLoading
      effects={[asciiEffect(options)]}
    />
  );
}

const failVideo = () => 'fail' as const;

export function AsciiVideo({
  src,
  fit = 'contain',
  className,
  style,
  trimBefore,
  trimAfter,
  durationInFrames,
  playbackRate,
  muted = true,
  ...options
}: AsciiVideoProps) {
  return (
    <Video
      src={src}
      className={className}
      style={effectStyle(style)}
      objectFit={fit}
      trimBefore={trimBefore}
      trimAfter={trimAfter}
      durationInFrames={durationInFrames}
      playbackRate={playbackRate}
      muted={muted}
      disallowFallbackToOffthreadVideo
      onError={failVideo}
      pauseWhenBuffering
      effects={[asciiEffect(options)]}
    />
  );
}
