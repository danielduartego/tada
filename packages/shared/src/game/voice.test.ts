import { describe, expect, it } from 'vitest';
import { GAME_CLIPS } from './clips';
import { makeQuestion } from './questions';
import { mulberry32 } from './rng';
import { SKILLS, type SkillId } from './skills';
import {
  GAME_VOICE_KEYS,
  GAME_VOICE_LINES,
  MAX_VOICE_RUN_CHARS,
  gameVoiceSettings,
  isVoiceId,
  voicePlan,
  voiceProgressText,
  voiceUrl,
} from './voice';

describe('the line catalogue', () => {
  it('has every key the game says: all prompts, praise, Your turn, the finale', () => {
    const rng = mulberry32(5);
    for (const s of SKILLS)
      for (let level = 1; level <= s.levels.length; level++)
        for (let i = 0; i < 300; i++) {
          const key = makeQuestion(s.id as SkillId, level, rng).promptClip;
          expect(GAME_VOICE_LINES[key], key).toBeTypeOf('string');
        }
    // The TV's own lines (TeamQuest.tsx, lib/game.ts).
    for (const key of [
      'your-turn',
      'got-it',
      'yes',
      'try-again',
      'teamwork',
      'blast-off',
      'say-again',
    ])
      expect(GAME_VOICE_LINES[key], key).toBeTypeOf('string');
    for (const key of Object.keys(GAME_CLIPS)) expect(GAME_VOICE_LINES[key]).toBe(GAME_CLIPS[key]);
  });

  it('keys are file-name safe and the words are short', () => {
    for (const k of GAME_VOICE_KEYS) expect(k).toMatch(/^[a-z0-9-]+$/);
    for (const t of Object.values(GAME_VOICE_LINES)) expect(t.length).toBeLessThanOrEqual(60);
    expect(GAME_VOICE_LINES['say-again']).toBe('Can you say it again?');
  });
});

describe('the cost guard', () => {
  it('a full run of the catalogue fits well under the limit', () => {
    const plan = voicePlan({});
    expect(plan.todo.length).toBe(GAME_VOICE_KEYS.length);
    expect(plan.ok).toBe(true);
    expect(plan.chars).toBeLessThan(MAX_VOICE_RUN_CHARS / 4);
  });

  it('skips lines already made and adds kid names', () => {
    const have = Object.fromEntries(GAME_VOICE_KEYS.slice(1).map((k) => [k, 'https://x/' + k]));
    const plan = voicePlan(have, [{ key: 'name:k1', text: 'Mila' }]);
    expect(plan.todo.map((j) => j.key)).toEqual([GAME_VOICE_KEYS[0], 'name:k1']);
    expect(plan.chars).toBe(GAME_VOICE_LINES[GAME_VOICE_KEYS[0]!]!.length + 'Mila'.length);
  });

  it('refuses a run over 20,000 characters', () => {
    const big = { a: 'x'.repeat(MAX_VOICE_RUN_CHARS), b: 'y' };
    expect(voicePlan({}, [], big)).toMatchObject({ ok: false, chars: MAX_VOICE_RUN_CHARS + 1 });
    expect(voicePlan({ b: 'u' }, [], big).ok).toBe(true);
  });
});

describe('manifest fallback', () => {
  it('uses the generated clip when there is one, else nothing (the built-in clip plays)', () => {
    const m = {
      lines: { 'your-turn': 'https://firebasestorage.googleapis.com/a.mp3', bad: 'nope' },
    };
    expect(voiceUrl(m, 'your-turn')).toBe('https://firebasestorage.googleapis.com/a.mp3');
    expect(voiceUrl(m, 'got-it')).toBeUndefined();
    expect(voiceUrl(m, 'bad')).toBeUndefined();
    expect(voiceUrl(null, 'your-turn')).toBeUndefined();
  });
});

describe('settings.gameVoice', () => {
  it('reads a voice id and optional name; junk means today’s clips', () => {
    expect(
      gameVoiceSettings({ settings: { gameVoice: { voiceId: 'EXAVITQu4vr4xnSDxMaL' } } }),
    ).toEqual({
      voiceId: 'EXAVITQu4vr4xnSDxMaL',
    });
    expect(
      gameVoiceSettings({
        settings: { gameVoice: { voiceId: 'EXAVITQu4vr4xnSDxMaL', name: ' Sarah ' } },
      }),
    ).toEqual({ voiceId: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah' });
    expect(gameVoiceSettings({ settings: {} })).toBeNull();
    expect(gameVoiceSettings({ settings: { gameVoice: { voiceId: 'a/b' } } })).toBeNull();
    expect(gameVoiceSettings(null)).toBeNull();
    expect(isVoiceId('short')).toBe(false);
  });

  it('progress words', () => {
    expect(voiceProgressText(0, 85)).toBe('Making 85 lines…');
    expect(voiceProgressText(85, 85)).toBe('Ready');
    expect(voiceProgressText(3, 85, 'error')).toMatch(/went wrong/);
  });
});
