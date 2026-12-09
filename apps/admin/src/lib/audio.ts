/**
 * Task voice clips (TASK-010): limits and checks, pure and unit-tested. The Storage rules
 * enforce the same size and type limits.
 */
export const CLIP_MAX_SECONDS = 10;
export const CLIP_MAX_BYTES = 1024 * 1024;

/** Recorder formats to try, best first: AAC (Safari, plays everywhere), then Opus. */
export const RECORDER_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'] as const;

/** The first recorder format this browser supports, or '' to let it choose. */
export function recorderType(isSupported: (type: string) => boolean): string {
  return RECORDER_TYPES.find((t) => isSupported(t)) ?? '';
}

/** The content type to store: the media type without parameters ("audio/webm"). */
export const baseType = (type: string) => type.split(';')[0]!.trim().toLowerCase();

/**
 * Why a clip can't be used, in words for the parent, or null when it's fine.
 * `seconds` is null when the length is unknown (a fresh recording, capped by its timer).
 */
export function clipProblem(clip: { type: string; size: number; seconds: number | null }): string | null {
  if (!baseType(clip.type).startsWith('audio/')) return 'That isn’t an audio file. Try an MP3, M4A or a recording.';
  if (clip.size === 0) return 'That file is empty.';
  if (clip.size > CLIP_MAX_BYTES) return 'That clip is over 1 MB. Keep it short, up to 10 seconds.';
  if (clip.seconds !== null && !(clip.seconds <= CLIP_MAX_SECONDS + 0.5))
    return Number.isFinite(clip.seconds)
      ? `That clip is ${Math.round(clip.seconds)} seconds. Keep it to 10 seconds or less.`
      : 'Couldn’t read how long that clip is. Try another file, or record one here.';
  return null;
}
