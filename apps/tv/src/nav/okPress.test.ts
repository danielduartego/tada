import { describe, expect, it } from 'vitest';
import { OkPress } from './okPress';

describe('OkPress: mark on release, never after a hold', () => {
  it('a tap activates its tile on release, not on press', () => {
    const ok = new OkPress<string>();
    expect(ok.down('theo/potty', false)).toBe(true);
    expect(ok.pressed).toBe(true);
    expect(ok.up()).toBe('theo/potty');
    expect(ok.pressed).toBe(false);
  });

  it('a 2 s hold fires once and its release activates nothing', () => {
    const ok = new OkPress<string>();
    ok.down('theo/potty', false);
    expect(ok.hold()).toBe(true);
    expect(ok.holding).toBe(true);
    // Repeats while held don't start a new press or fire again.
    expect(ok.down('theo/potty', true)).toBe(false);
    expect(ok.down('menu/close', false)).toBe(false);
    expect(ok.hold()).toBe(false);
    expect(ok.up()).toBeNull();
    expect(ok.holding).toBe(false);
  });

  it('key repeats never start a press', () => {
    const ok = new OkPress<string>();
    expect(ok.down('a', true)).toBe(false);
    expect(ok.up()).toBeNull();
  });

  it('a second down while pressed keeps the first target', () => {
    const ok = new OkPress<string>();
    ok.down('a', false);
    expect(ok.down('b', false)).toBe(false);
    expect(ok.up()).toBe('a');
  });

  it('the next tap after a hold works normally', () => {
    const ok = new OkPress<string>();
    ok.down('a', false);
    ok.hold();
    ok.up();
    expect(ok.down('b', false)).toBe(true);
    expect(ok.up()).toBe('b');
  });

  it('cancel drops the press; nothing focused means no press', () => {
    const ok = new OkPress<string>();
    ok.down('a', false);
    ok.cancel();
    expect(ok.up()).toBeNull();
    expect(ok.down(null, false)).toBe(false);
  });
});
