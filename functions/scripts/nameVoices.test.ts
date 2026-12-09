import { describe, expect, it } from 'vitest';
import { backfillPatch } from './nameVoices';

const URL = 'https://firebasestorage.googleapis.com/v0/b/x/o/k?alt=media&token=t';

describe('backfillPatch (npm run backfill:names)', () => {
  it('asks for a clip for kids made before kidNameVoice', () => {
    expect(backfillPatch({ name: 'Mila' })).toEqual({ nameAudioBy: 'auto' });
    // Already 'auto' but no clip (e.g. it failed): a different change re-fires the trigger.
    expect(backfillPatch({ name: 'Noor', nameAudioBy: 'auto' })).toEqual({ nameAudioFor: '' });
  });

  it("leaves kids with a clip, or a parent's recording, alone", () => {
    expect(
      backfillPatch({ name: 'Noor', nameAudioUrl: URL, nameAudioBy: 'auto', nameAudioFor: 'Noor' }),
    ).toBeNull();
    expect(backfillPatch({ name: 'Noor', nameAudioUrl: URL, nameAudioBy: 'parent' })).toBeNull();
    expect(backfillPatch({ name: '' })).toBeNull();
  });
});
