import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { kidShade } from '@tada/shared';
import { TaskTile } from './parts';

const CSS = readFileSync(fileURLToPath(new URL('../styles.css', import.meta.url)), 'utf8');
/** The declarations of the rule whose selector list contains `selector`. */
const ruleFor = (selector: string): string => {
  const at = CSS.indexOf(selector);
  if (at < 0) return '';
  return CSS.slice(CSS.indexOf('{', at) + 1, CSS.indexOf('}', at));
};

describe('task tiles: two states (TASK-018)', () => {
  const shade = kidShade('#7650C4', 0);
  const tile = (state: 'todo' | 'done') =>
    renderToStaticMarkup(
      <TaskTile label="Teeth" icon="teeth" state={state} shade={shade} tile="k/t" />,
    );

  it('renders an undone tile as the plain card and a done one with the check', () => {
    expect(tile('todo')).toContain('class="focusable task todo"');
    expect(tile('todo')).toContain('aria-label="Teeth"');
    expect(tile('done')).toContain('class="focusable task done"');
    expect(tile('done')).toContain('aria-label="Teeth, done"');
    expect(tile('done')).toContain('class="badge"');
  });

  it('has no separate "next" style', () => {
    expect(CSS).not.toMatch(/\.task\.next/);
  });

  it('the focused undone tile is the full kid colour with --kid-on text, lifted', () => {
    const focused = ruleFor('.focusable.task.todo.is-focused {');
    expect(focused).toContain('background: var(--kid)');
    expect(focused).toContain('color: var(--kid-on)');
    expect(focused).toContain('transform: translateY(-8px)');
    expect(CSS).toMatch(/\.focusable\.task\.todo:focus,\s*\.focusable\.task\.todo\.is-focused \{/);
    // …and keeps the Ink focus ring every focusable has.
    expect(ruleFor('.focusable.is-focused {')).toContain('outline: var(--ring)');
  });
});

describe('home under the cartoon player (TASK-026)', () => {
  it("isn't painted, but Parent mode and the banners over it are", () => {
    for (const part of ['.topbar', '.home', '.footbar'])
      expect(CSS).toContain(`.home-stage.covered > ${part}`);
    expect(ruleFor('.home-stage.covered > .footbar')).toContain('visibility: hidden');
    expect(CSS).not.toMatch(/\.covered > :not/);
  });
});
