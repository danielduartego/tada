import { describe, expect, it } from 'vitest';
import { CLIP_MAX_BYTES, baseType, clipProblem, recorderType } from './audio';

describe('clipProblem', () => {
  const ok = { type: 'audio/mpeg', size: 50_000, seconds: 3 };

  it('accepts short audio files and fresh recordings', () => {
    expect(clipProblem(ok)).toBeNull();
    expect(clipProblem({ ...ok, type: 'audio/webm;codecs=opus', seconds: null })).toBeNull();
    expect(clipProblem({ ...ok, size: CLIP_MAX_BYTES, seconds: 10 })).toBeNull();
    expect(clipProblem({ ...ok, seconds: 10.4 })).toBeNull(); // rounding in the file header
  });

  it('refuses other types, empty, big and long clips', () => {
    expect(clipProblem({ ...ok, type: 'video/mp4' })).toMatch(/audio file/);
    expect(clipProblem({ ...ok, type: '' })).toMatch(/audio file/);
    expect(clipProblem({ ...ok, size: 0 })).toMatch(/empty/);
    expect(clipProblem({ ...ok, size: CLIP_MAX_BYTES + 1 })).toMatch(/1 MB/);
    expect(clipProblem({ ...ok, seconds: 12 })).toMatch(/12 seconds/);
    expect(clipProblem({ ...ok, seconds: Infinity })).toMatch(/how long/);
    expect(clipProblem({ ...ok, seconds: NaN })).toMatch(/how long/);
  });
});

describe('recorder formats', () => {
  it('picks the first supported type', () => {
    expect(recorderType((t) => t.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus');
    expect(recorderType((t) => t === 'audio/mp4')).toBe('audio/mp4');
    expect(recorderType(() => false)).toBe('');
  });

  it('stores the type without parameters', () => {
    expect(baseType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(baseType('Audio/MP4')).toBe('audio/mp4');
  });
});
