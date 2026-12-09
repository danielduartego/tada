import { describe, expect, it } from 'vitest';
import {
  cartoonsSummary,
  clock,
  kidsSummary,
  scheduleSummary,
  tvsSummary,
  voiceStatus,
} from './summaries';

describe('settings summaries', () => {
  it('lists kids', () => {
    expect(kidsSummary([])).toBe('No kids yet');
    expect(kidsSummary(['Theo'])).toBe('Theo');
    expect(kidsSummary(['Theo', 'Ava'])).toBe('Theo and Ava');
    expect(kidsSummary(['Theo', 'Ava', 'Mia'])).toBe('Theo, Ava and Mia');
  });

  it('sums up the schedule', () => {
    const weekdays = { mon: '08:15', tue: '08:15', wed: '08:15', thu: '08:15', fri: '08:15' };
    expect(scheduleSummary({ leaveTimes: weekdays })).toBe('Leave at 8:15 on weekdays');
    expect(scheduleSummary({ leaveTimes: { ...weekdays, sat: '08:15', sun: '08:15' } })).toBe(
      'Leave at 8:15 every day',
    );
    expect(scheduleSummary({ leaveTimes: { mon: '07:50', wed: '07:50' } })).toBe(
      'Leave at 7:50 on Mon and Wed',
    );
    expect(scheduleSummary({ leaveTimes: { ...weekdays, fri: '09:00' } })).toBe(
      'Leave times on 5 days',
    );
    expect(scheduleSummary({ leaveTimes: {} })).toBe('No leave times');
    expect(scheduleSummary({ leaveTimes: { mon: '13:30' } })).toBe('Leave at 1:30 on Mon');
  });

  it('sums up cartoons and TVs', () => {
    expect(cartoonsSummary(20, 3)).toBe('20 min a day, 3 videos');
    expect(cartoonsSummary(15, 1)).toBe('15 min a day, 1 video');
    expect(cartoonsSummary(30, 0)).toBe('30 min a day, no videos yet');
    expect(tvsSummary(1)).toBe('1 paired');
    expect(tvsSummary(0)).toBe('None paired yet');
    expect(tvsSummary(undefined)).toBe('…');
  });
});

describe('voiceStatus', () => {
  it('shows the parent clip first, then the built-in prompts', () => {
    expect(voiceStatus({ icon: 'breakfast', audioUrl: 'https://x', audioSeconds: 3.2 })).toBe(
      'Your voice, 3 s',
    );
    expect(voiceStatus({ icon: 'shoes', audioUrl: 'https://x', audioSeconds: 0.3 })).toBe(
      'Your voice, 1 s',
    );
    expect(voiceStatus({ icon: 'shoes', audioUrl: 'https://x' })).toBe('Your voice');
    expect(voiceStatus({ icon: 'potty' })).toBe('Built-in voice');
    expect(voiceStatus({ icon: 'shoes' })).toBe('No voice yet');
  });

  it('formats clip times', () => {
    expect(clock(3.2)).toBe('0:03');
    expect(clock(65)).toBe('1:05');
    expect(clock(NaN)).toBe('0:00');
  });
});
