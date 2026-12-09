import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  WINDOW_DAYS,
  occurrenceId,
  parseFeed,
  pickIcon,
  syncWindow,
  tagKids,
  toDelete,
  toEventDocs,
} from './calendar';

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

const TZ = 'America/Vancouver';
// Thursday 2026-11-12, 9:00 am in BC (permanent UTC-7).
const NOW = Date.parse('2026-11-12T16:00:00Z');
const { from, to } = syncWindow(NOW, TZ);
const KIDS = [
  { id: 'mila', name: 'Mila' },
  { id: 'noor', name: 'Noor' },
];

const iso = (d: Date) => d.toISOString();
const brief = (ics: string) =>
  parseFeed(ics, from, to, TZ).map(
    (o) => `${iso(o.start)} ${o.allDay ? 'all-day ' : ''}${o.title}`,
  );

describe('syncWindow', () => {
  it('runs from midnight today in the family zone for 30 days', () => {
    expect(iso(from)).toBe('2026-11-12T07:00:00.000Z');
    expect(iso(to)).toBe('2026-12-12T07:00:00.000Z');
    expect(WINDOW_DAYS).toBe(30);
  });
});

describe('parseFeed: single events', () => {
  const occ = parseFeed(fixture('basic.ics'), from, to, TZ);

  it('reads TZID, UTC, floating and all-day times; skips cancelled, past and far events', () => {
    expect(brief(fixture('basic.ics'))).toEqual([
      '2026-11-12T22:30:00.000Z Mila dance class',
      '2026-11-13T07:00:00.000Z all-day Pro-D Day (no school)',
      '2026-11-14T17:00:00.000Z Library story time', // floating 10:00 → family zone
      '2026-11-16T17:00:00.000Z Noor dentist', // UTC stays UTC
      '2026-11-21T07:00:00.000Z all-day Noor and Mila weekend camp',
    ]);
  });

  it('keeps end times; all-day ends at midnight after the last day', () => {
    const dance = occ.find((o) => o.title.startsWith('Mila dance'))!;
    expect(iso(dance.end)).toBe('2026-11-12T23:30:00.000Z');
    const camp = occ.find((o) => o.title.includes('camp'))!;
    expect(iso(camp.end)).toBe('2026-11-23T07:00:00.000Z');
    expect(camp.allDay).toBe(true);
  });

  it('gives each occurrence a stable id', () => {
    const again = parseFeed(fixture('basic.ics'), from, to, TZ);
    expect(again.map((o) => o.id)).toEqual(occ.map((o) => o.id));
    expect(new Set(occ.map((o) => o.id)).size).toBe(occ.length);
    expect(occurrenceId('a', '1')).not.toBe(occurrenceId('a', '2'));
  });
});

describe('parseFeed: recurrence', () => {
  it('expands weekly, COUNT, UNTIL and yearly rules, with EXDATE, moves and cancellations', () => {
    expect(brief(fixture('recurring.ics'))).toEqual([
      '2026-11-12T15:30:00.000Z Daycare drop-off',
      '2026-11-12T23:00:00.000Z Swim lessons',
      '2026-11-13T15:30:00.000Z Daycare drop-off', // UNTIL 11-13 ends the series
      '2026-11-14T17:00:00.000Z Mila soccer',
      '2026-11-17T23:00:00.000Z Swim lessons',
      // 11-19 is an EXDATE
      "2026-11-20T07:00:00.000Z all-day Mila's birthday party", // yearly from 2025
      '2026-11-21T17:00:00.000Z Mila soccer', // COUNT=2: no third week
      '2026-11-26T00:00:00.000Z Swim lessons (moved)', // 11-24 moved to 11-25 5 pm
      // 11-26 is cancelled
      '2026-12-01T23:00:00.000Z Swim lessons',
      '2026-12-03T23:00:00.000Z Swim lessons',
      '2026-12-08T23:00:00.000Z Swim lessons',
      '2026-12-10T23:00:00.000Z Swim lessons',
    ]);
  });

  it('a moved occurrence keeps the id of its original slot', () => {
    const occ = parseFeed(fixture('recurring.ics'), from, to, TZ);
    const moved = occ.find((o) => o.title.endsWith('(moved)'))!;
    expect(moved.id).toBe(occurrenceId('swim-weekly@google.com', '2026-11-24T16:00:00'));
  });

  it('includes an event already in progress at the window start', () => {
    const late = parseFeed(fixture('recurring.ics'), new Date('2026-11-12T23:15:00Z'), to, TZ);
    expect(late[0]!.title).toBe('Swim lessons');
  });
});

describe('tagKids', () => {
  it('matches whole names in any case, including possessives', () => {
    expect(tagKids('Mila dance class', KIDS)).toEqual(['mila']);
    expect(tagKids('MILA soccer', KIDS)).toEqual(['mila']);
    expect(tagKids("Mila's birthday party", KIDS)).toEqual(['mila']);
    expect(tagKids('Dentist: noor', KIDS)).toEqual(['noor']);
    expect(tagKids('Noor and Mila weekend camp', KIDS)).toEqual(['mila', 'noor']);
  });

  it('does not match inside other words, and no name means everyone', () => {
    expect(tagKids('Noora sleepover', KIDS)).toEqual([]);
    expect(tagKids('Pajamas day', KIDS)).toEqual([]);
    expect(tagKids('Library story time', KIDS)).toEqual([]);
  });

  it('handles accents, hyphens and regex characters in names', () => {
    const kids = [
      { id: 'a', name: 'Zoë' },
      { id: 'b', name: 'Ana-Maria' },
      { id: 'c', name: 'C.J.' },
      { id: 'd', name: '  ' },
    ];
    expect(tagKids('zoë swim', kids)).toEqual(['a']);
    expect(tagKids('Zoey swim', kids)).toEqual([]);
    expect(tagKids('Ana-Maria piano', kids)).toEqual(['b']);
    expect(tagKids('C.J. soccer', kids)).toEqual(['c']);
    expect(tagKids('CxJx soccer', kids)).toEqual([]);
  });
});

describe('pickIcon', () => {
  it('picks by keyword', () => {
    const cases: [string, string][] = [
      ['Mila dance class', 'dance'],
      ['Ballet', 'dance'],
      ['Swim lessons', 'swim'],
      ['Swimming at the pool', 'swim'],
      ['Library story time', 'library'],
      ['Dr. Patel check-up', 'doctor'],
      ['Doctor', 'doctor'],
      ['Noor dentist', 'dentist'],
      ['Pro-D Day', 'school'],
      ['Preschool open house', 'school'],
      ["Mila's birthday party", 'birthday'],
      ['Soccer practice', 'soccer'],
      ['Piano lesson', 'music'],
      ['Music class', 'music'],
      ['Grandma visits', 'star'],
      ['Weekend camp', 'star'],
    ];
    for (const [title, icon] of cases) expect(pickIcon(title), title).toBe(icon);
  });

  it('prefers the more specific keyword', () => {
    expect(pickIcon('Dentist at the clinic')).toBe('dentist');
    expect(pickIcon('Birthday at the pool')).toBe('birthday');
    expect(pickIcon('Dance class')).toBe('dance');
  });

  it('does not match parts of words', () => {
    expect(pickIcon('Classical concert')).toBe('star');
    expect(pickIcon('Drive to Grandpa')).toBe('star');
  });
});

describe('write plan', () => {
  it('builds event docs and deletes events the feed dropped', () => {
    const first = toEventDocs(parseFeed(fixture('basic.ics'), from, to, TZ), KIDS);
    expect([...first.values()][0]).toEqual({
      title: 'Mila dance class',
      start: new Date('2026-11-12T22:30:00Z'),
      end: new Date('2026-11-12T23:30:00Z'),
      allDay: false,
      kidIds: ['mila'],
      icon: 'dance',
    });

    // The dentist appointment is removed from the calendar.
    const edited = fixture('basic.ics')
      .split(/(?=BEGIN:VEVENT)/)
      .filter((part) => !part.includes('UID:dentist-1@google.com'))
      .join('');
    expect(edited).not.toContain('dentist-1');
    expect(edited.trim().endsWith('END:VCALENDAR')).toBe(true);
    const next = toEventDocs(parseFeed(edited, from, to, TZ), KIDS);
    const gone = toDelete([...first.keys(), 'stale-from-last-month'], next);
    expect(gone).toHaveLength(2);
    expect(gone).toContain('stale-from-last-month');
    expect(first.get(gone.find((id) => id !== 'stale-from-last-month')!)!.title).toBe(
      'Noor dentist',
    );
    expect(next.size).toBe(first.size - 1);
  });
});
