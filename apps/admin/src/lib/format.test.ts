import { describe, expect, it } from 'vitest';
import { ago, errorText, timezones } from './format';

describe('ago', () => {
  const now = Date.parse('2026-11-10T12:00:00Z');
  it('reads naturally', () => {
    expect(ago(undefined, now)).toBe('never');
    expect(ago(now - 10_000, now)).toBe('just now');
    expect(ago(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(ago(now - 3 * 3_600_000, now)).toBe('3 h ago');
    expect(ago(now - 26 * 3_600_000, now)).toBe('1 day ago');
    expect(ago(now - 72 * 3_600_000, now)).toBe('3 days ago');
  });
});

describe('timezones', () => {
  it('includes the current zone', () => {
    const { current, all } = timezones();
    expect(all).toContain(current);
  });
});

describe('errorText', () => {
  it('drops the HTTP status the Functions SDK appends', () => {
    expect(
      errorText({
        code: 'functions/failed-precondition',
        message: "Google Calendar didn't accept this address. [400]",
      }),
    ).toBe("Google Calendar didn't accept this address.");
    expect(errorText({ code: 'functions/not-found', message: 'Code not found or expired [404]' })).toBe(
      'Code not found or expired',
    );
    expect(errorText({ code: 'functions/x', message: 'Room [12] is fine' })).toBe('Room [12] is fine');
  });

  it('shows the function message, but not internal errors', () => {
    expect(errorText({ code: 'functions/not-found', message: 'Code not found or expired' })).toBe(
      'Code not found or expired',
    );
    expect(errorText({ code: 'functions/internal', message: 'INTERNAL' })).toMatch(/went wrong/);
  });
});
