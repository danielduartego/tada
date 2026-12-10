import { describe, expect, it } from 'vitest';
import * as paths from './paths';

describe('paths', () => {
  const familyId = 'fam1';

  it('scopes every family collection under families/{familyId}', () => {
    const built = [
      paths.familyDoc(familyId),
      paths.kidsCol(familyId),
      paths.kidDoc(familyId, 'k1'),
      paths.tasksCol(familyId),
      paths.taskDoc(familyId, 't1'),
      paths.daysCol(familyId),
      paths.dayDoc(familyId, '2026-11-10'),
      paths.eventsCol(familyId),
      paths.eventDoc(familyId, 'e1'),
      paths.videosCol(familyId),
      paths.videoDoc(familyId, 'v1'),
      paths.membersCol(familyId),
      paths.memberDoc(familyId, 'u1'),
      paths.privateCalendarDoc(familyId),
      paths.gameProgressCol(familyId),
      paths.gameProgressDoc(familyId, 'k1'),
    ];
    for (const p of built) expect(p.startsWith(`families/${familyId}`)).toBe(true);
  });

  it('puts task audio under the family, in Storage', () => {
    expect(paths.taskAudioPath('fam1', 'teeth')).toBe('families/fam1/audio/teeth');
    expect(() => paths.taskAudioPath('fam1', 'a/b')).toThrow();
  });

  it("puts the game voice's manifest and lines under the family (TASK-020)", () => {
    expect(paths.gameVoiceDoc('fam1', 'v123')).toBe('families/fam1/gameVoices/v123');
    expect(paths.gameVoiceAudioPath('fam1', 'v123', 'your-turn')).toBe(
      'families/fam1/audio/game/v123/your-turn.mp3',
    );
    expect(() => paths.gameVoiceAudioPath('fam1', 'a/b', 'k')).toThrow();
    expect(() => paths.gameVoiceAudioPath('fam1', 'v', 'a/b')).toThrow();
  });

  it("puts a kid's name clip under the family's audio", () => {
    expect(paths.kidNameAudioPath('fam1', 'k1')).toBe('families/fam1/audio/kids/k1-name');
    expect(() => paths.kidNameAudioPath('fam1', 'a/b')).toThrow();
  });

  it('puts Team Quest progress under the family, one doc per kid', () => {
    expect(paths.gameProgressDoc('fam1', 'k1')).toBe('families/fam1/gameProgress/k1');
    expect(() => paths.gameProgressDoc('fam1', 'a/b')).toThrow();
  });

  it('builds the expected day path', () => {
    expect(paths.dayDoc(familyId, '2026-11-10')).toBe('families/fam1/days/2026-11-10');
  });

  it('rejects ids that would escape their segment', () => {
    expect(() => paths.familyDoc('')).toThrow();
    expect(() => paths.familyDoc('a/b')).toThrow();
    expect(() => paths.kidDoc(familyId, '../x')).toThrow();
    expect(() => paths.dayDoc(familyId, '2026-1-1')).toThrow();
  });

  it('keeps the shared top-level collections outside families', () => {
    expect(paths.deviceDoc('d1')).toBe('devices/d1');
    expect(paths.pairingCodeDoc('ABC123')).toBe('pairingCodes/ABC123');
    expect(paths.developmentContentDoc('3y')).toBe('content/development/ages/3y');
  });
});

describe('TaskTracker metrics docs (TASK-033)', () => {
  it('tracker/metrics and a weekly snapshot tracker/metrics-YYYY-WW', () => {
    expect(paths.trackerMetricsDoc()).toBe('tracker/metrics');
    expect(paths.trackerMetricsWeekDoc('2026-50')).toBe('tracker/metrics-2026-50');
    expect(() => paths.trackerMetricsWeekDoc('2026/50')).toThrow();
    expect(() => paths.trackerMetricsWeekDoc('50')).toThrow();
  });
});
