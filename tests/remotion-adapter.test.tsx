import {describe, expect, it} from 'vitest';
import {CanvasImage} from 'remotion';
import {Video} from '@remotion/media';
import {asciiEffect, AsciiImage, AsciiVideo} from '../src/index.js';

describe('Remotion element adapters (no browser)', () => {
  it('wires a single native Video with one canonical timing/decoding path', () => {
    const media = AsciiVideo({src: 'clip.mp4', trimBefore: 30, trimAfter: 150, playbackRate: 1.5});
    expect(media.type).toBe(Video);
    expect(media.props).toMatchObject({
      src: 'clip.mp4',
      objectFit: 'contain',
      trimBefore: 30,
      trimAfter: 150,
      playbackRate: 1.5,
      muted: true,
      disallowFallbackToOffthreadVideo: true,
      pauseWhenBuffering: true,
    });
    expect(media.props.effects).toHaveLength(1);
    expect(media.props.onVideoFrame).toBeUndefined();
    expect(media.props.onError(new Error('codec'))).toBe('fail');
  });

  it('forwards source span and runtime styling without exposing decode overrides', () => {
    const rate = (frame: number) => frame / 60 + 1;
    const media = AsciiVideo({
      src: 'clip.mp4',
      durationInFrames: 75,
      playbackRate: rate,
      muted: false,
      className: 'plate',
      fit: 'cover',
      style: {width: 960, objectFit: 'fill'},
    });
    expect(media.props).toMatchObject({
      durationInFrames: 75,
      playbackRate: rate,
      muted: false,
      objectFit: 'cover',
      className: 'plate',
      style: {width: 960, height: '100%', objectFit: undefined},
    });
  });

  it('uses the same effect and lets Remotion hold before image readiness', () => {
    const params = {columns: 19, charset: ' 01', intensity: 0.4, colorMode: 'monochrome'} as const;
    const image = AsciiImage({src: 'plate.png', fit: 'cover', ...params});
    const video = AsciiVideo({src: 'clip.mp4', ...params});
    expect(image.type).toBe(CanvasImage);
    expect(image.props).toMatchObject({
      src: 'plate.png',
      style: {width: '100%', height: '100%', objectFit: 'cover'},
      pauseWhenLoading: true,
    });
    expect(image.props.effects[0].definition).toBe(video.props.effects[0].definition);
    expect(video.props.effects[0]).toEqual(asciiEffect(params));
    expect(image.props.effects[0]).toEqual(asciiEffect(params));
    expect(video.props.effects[0].params).toMatchObject(params);
    const changed = AsciiVideo({src: 'clip.mp4', ...params, intensity: 0.5});
    expect(changed.props.effects[0].effectKey).not.toBe(video.props.effects[0].effectKey);
    expect(() => AsciiVideo({src: 'clip.mp4', intensity: 2})).toThrow(/intensity/);
  });

  it('validates ASCII options before returning a native descriptor', () => {
    expect(asciiEffect().effectKey).toBe(asciiEffect({intensity: 1, glow: 0}).effectKey);
    expect(() => asciiEffect({intensity: 2})).toThrow(/intensity/);
    expect(() => asciiEffect({columns: 0})).toThrow(/columns/);
    expect(() => asciiEffect({charset: '\n'})).toThrow(/charset/i);
  });
});
