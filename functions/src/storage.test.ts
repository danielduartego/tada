import { describe, expect, it } from 'vitest';
import { downloadUrl } from './nameVoice';

describe('downloadUrl', () => {
  it('builds a Firebase Storage download URL with the token (rules-free for <audio>)', () => {
    expect(downloadUrl('mytada.appspot.com', 'families/f/audio/game/v/your-turn.mp3', 't1')).toBe(
      'https://firebasestorage.googleapis.com/v0/b/mytada.appspot.com/o/families%2Ff%2Faudio%2Fgame%2Fv%2Fyour-turn.mp3?alt=media&token=t1',
    );
    expect(downloadUrl('b', 'a/b', 't', '127.0.0.1:9199')).toBe(
      'http://127.0.0.1:9199/v0/b/b/o/a%2Fb?alt=media&token=t',
    );
  });
});
