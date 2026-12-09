/**
 * Prints every Team Quest line as "key<TAB>text", one per line, for make-audio.sh. The
 * list is GAME_VOICE_LINES in @tada/shared (GAME_CLIPS plus the host's extra lines, such
 * as "Can you say it again?"), so the text lives in one place.
 *   npx tsx apps/tv/scripts/game-clips.ts
 */
import { GAME_VOICE_LINES } from '../../../packages/shared/src/game/voice';

for (const [key, text] of Object.entries(GAME_VOICE_LINES)) console.log(`${key}\t${text}`);
