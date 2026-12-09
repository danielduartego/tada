import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GAME_VOICE_KEYS, VOICE_ICONS } from '@tada/shared';
import { describe, expect, it } from 'vitest';

const AUDIO = fileURLToPath(new URL('../assets/audio', import.meta.url));

describe('built-in voice prompts', () => {
  it('VOICE_ICONS matches the prompt-*.m4a clips (the admin shows "Built-in voice" for these)', () => {
    const icons = readdirSync(AUDIO)
      .map((f) => /^prompt-(.+)\.m4a$/.exec(f)?.[1])
      .filter((x): x is string => !!x)
      .sort();
    expect([...VOICE_ICONS].sort()).toEqual(icons);
  });
});

describe('Team Quest clips', () => {
  it('every host line (GAME_VOICE_LINES) has a file in assets/audio/game, and nothing else is there', () => {
    const files = readdirSync(`${AUDIO}/game`)
      .map((f) => /^(.+)\.m4a$/.exec(f)?.[1])
      .filter((x): x is string => !!x)
      .sort();
    expect(files).toEqual([...GAME_VOICE_KEYS].sort());
  });
});

describe('Sound off (TASK-018)', () => {
  it("mutes the routine's voice, never Team Quest's", async () => {
    const { voiceAllowed } = await import('./sound');
    expect(voiceAllowed('routine', false)).toBe(false);
    expect(voiceAllowed('routine', true)).toBe(true);
    expect(voiceAllowed('game', false)).toBe(true);
    expect(voiceAllowed('game', true)).toBe(true);
  });
});
