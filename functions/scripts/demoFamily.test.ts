import { describe, expect, it } from 'vitest';
import { ageInYears, type Kid, type Task } from '@tada/shared';
import { buildDemoFamily, DEMO_FAMILY_ID } from './demoFamily';

const today = new Date('2026-11-10T12:00:00Z');
const docs = buildDemoFamily(today);
const under = (col: string) =>
  docs.filter((d) => d.path.startsWith(`families/${DEMO_FAMILY_ID}/${col}/`));

describe('buildDemoFamily', () => {
  it('creates 2 kids, 4 tasks and 3 videos', () => {
    expect(under('kids')).toHaveLength(2);
    expect(under('tasks')).toHaveLength(4);
    expect(under('videos')).toHaveLength(3);
  });

  it('uses the approved routine: potty, dress, breakfast, teeth', () => {
    const tasks = under('tasks')
      .map((d) => ({ id: d.path.split('/').pop(), ...(d.data as Task) }))
      .sort((a, b) => a.order - b.order);
    expect(tasks.map((t) => [t.id, t.label, t.icon])).toEqual([
      ['potty', 'Potty', 'potty'],
      ['dress', 'Get dressed', 'dress'],
      ['breakfast', 'Breakfast', 'breakfast'],
      ['teeth', 'Brush teeth', 'teeth'],
    ]);
  });

  it("seeds today's day (family timezone) with done tasks that exist", () => {
    // 12:00 UTC is 04:00 in Vancouver, still the same date.
    const days = under('days');
    expect(days.map((d) => d.path.split('/').pop())).toEqual(['2026-11-10']);
    const kids = (days[0]!.data as { kids: Record<string, { completed: object }> }).kids;
    const taskIds = under('tasks').map((d) => d.path.split('/').pop());
    for (const k of Object.values(kids)) {
      for (const id of Object.keys(k.completed)) expect(taskIds).toContain(id);
    }
  });

  it('makes the kids 3 and 5 years old today', () => {
    const ages = under('kids').map((d) => ageInYears((d.data as Kid).birthday, '2026-11-10'));
    expect(ages.sort()).toEqual([3, 5]);
  });

  it('keeps every non-device doc under families/{familyId}', () => {
    for (const d of docs) {
      if (d.path.startsWith('devices/')) continue;
      expect(d.path.startsWith(`families/${DEMO_FAMILY_ID}`)).toBe(true);
    }
  });

  it('links the demo TV to the demo family', () => {
    const device = docs.find((d) => d.path.startsWith('devices/'));
    expect(device?.data).toMatchObject({ familyId: DEMO_FAMILY_ID });
  });

  it('stores the parent uid on the member doc', () => {
    const member = docs.find((d) => d.path.includes('/members/'));
    expect(member?.path.endsWith('/demo-parent')).toBe(true);
    expect(member?.data).toMatchObject({ uid: 'demo-parent', role: 'owner' });
  });

  it('never puts the iCal URL on the family doc', () => {
    const family = docs.find((d) => d.path === `families/${DEMO_FAMILY_ID}`);
    expect(JSON.stringify(family?.data)).not.toMatch(/ical/i);
  });
});
