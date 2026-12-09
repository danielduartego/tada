import { describe, expect, it } from 'vitest';
import { NAME_VOICE_TEXT, nameVoiceAction, nameVoiceState } from './nameVoice';

const URL = 'https://firebasestorage.googleapis.com/v0/b/x/o/a?alt=media&token=t';

describe('nameVoiceAction (the kidNameVoice function)', () => {
  it('makes a clip for a new kid, and again after a rename', () => {
    expect(nameVoiceAction(null, { name: 'Mila' })).toEqual({ kind: 'make', name: 'Mila' });
    const made = {
      name: 'Mila',
      nameAudioUrl: URL,
      nameAudioBy: 'auto' as const,
      nameAudioFor: 'Mila',
    };
    expect(nameVoiceAction(made, { ...made, name: 'Mimi ' })).toEqual({
      kind: 'make',
      name: 'Mimi',
    });
  });

  it("does nothing once the clip says the name (its own write doesn't loop)", () => {
    const made = {
      name: 'Noor',
      nameAudioUrl: URL,
      nameAudioBy: 'auto' as const,
      nameAudioFor: 'Noor',
    };
    expect(nameVoiceAction({ name: 'Noor' }, made)).toEqual({ kind: 'none' });
    // Other edits (colour, buddy) leave it alone.
    expect(nameVoiceAction(made, { ...made })).toEqual({ kind: 'none' });
  });

  it("never replaces a parent's recording, even after a rename", () => {
    const mine = { name: 'Mila', nameAudioUrl: URL, nameAudioBy: 'parent' as const };
    expect(nameVoiceAction(null, mine)).toEqual({ kind: 'none' });
    expect(nameVoiceAction(mine, { ...mine, name: 'Camila' })).toEqual({ kind: 'none' });
  });

  it('makes it again when a parent goes back to the automatic voice', () => {
    const mine = { name: 'Mila', nameAudioUrl: URL, nameAudioBy: 'parent' as const };
    expect(nameVoiceAction(mine, { name: 'Mila', nameAudioBy: 'auto' })).toEqual({
      kind: 'make',
      name: 'Mila',
    });
  });

  it('removes the clip with the kid; ignores a nameless doc', () => {
    expect(nameVoiceAction({ name: 'Noor' }, null)).toEqual({ kind: 'remove' });
    expect(nameVoiceAction(null, null)).toEqual({ kind: 'none' });
    expect(nameVoiceAction(null, { name: '  ' })).toEqual({ kind: 'none' });
  });
});

describe('name clips in the game voice (TASK-020)', () => {
  const made = {
    name: 'Noor',
    nameAudioUrl: URL,
    nameAudioBy: 'auto' as const,
    nameAudioFor: 'Noor',
  };
  it('a Google clip is remade when the family picks an ElevenLabs voice, and kept otherwise', () => {
    expect(nameVoiceAction(null, made)).toEqual({ kind: 'none' });
    expect(nameVoiceAction(null, made, 'EXAVITQu4vr4xnSDxMaL')).toEqual({
      kind: 'make',
      name: 'Noor',
    });
    const inVoice = { ...made, nameAudioVoice: 'EXAVITQu4vr4xnSDxMaL' };
    expect(nameVoiceAction(null, inVoice, 'EXAVITQu4vr4xnSDxMaL')).toEqual({ kind: 'none' });
    // A parent's recording still wins.
    expect(
      nameVoiceAction(
        null,
        { name: 'Noor', nameAudioUrl: URL, nameAudioBy: 'parent' },
        'EXAVITQu4vr4xnSDxMaL',
      ),
    ).toEqual({ kind: 'none' });
  });
});

describe('nameVoiceState (Edit a kid)', () => {
  it('says whose voice it is', () => {
    expect(nameVoiceState({ name: 'Noor', nameAudioUrl: URL, nameAudioBy: 'parent' })).toBe(
      'parent',
    );
    expect(
      nameVoiceState({
        name: 'Noor',
        nameAudioUrl: URL,
        nameAudioBy: 'auto',
        nameAudioFor: 'Noor',
      }),
    ).toBe('auto');
    expect(nameVoiceState({ name: 'Noora', nameAudioUrl: URL, nameAudioFor: 'Noor' })).toBe(
      'making',
    );
    expect(nameVoiceState({ name: 'Noor' })).toBe('making');
    expect(NAME_VOICE_TEXT.auto).toBe('Name voice: built automatically');
  });
});
