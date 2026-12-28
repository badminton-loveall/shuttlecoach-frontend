import { describe, it, expect } from 'vitest';
import { editSchedule, groupByDrillCategory } from './categorySchedule';

const categories: Record<string, string> = { bh1: 'Backhand', bh2: 'Backhand', fh1: 'Forehand' };
const categoryOf = (id: string) => categories[id];

const legacy = {
  totalDays: 3,
  categories: [
    {
      id: 'c1',
      name: '',
      tracks: [
        { id: 't1', days: { 1: ['bh1', 'fh1'] } },
        { id: 't2', days: { 1: ['bh1'], 2: ['bh2', 'gone'] } },
      ],
    },
  ],
};

describe('category schedule', () => {
  it('folds custom categories and tracks into drill category rows', () => {
    const rows = groupByDrillCategory(legacy, categoryOf);
    expect(Object.fromEntries(rows)).toEqual({
      Backhand: { 1: ['bh1'], 2: ['bh2'] },
      Forehand: { 1: ['fh1'] },
      Other: { 2: ['gone'] },
    });
  });

  it('puts added drills in their own category, one track each', () => {
    const next = editSchedule({ totalDays: 2, categories: [] }, categoryOf, {
      add: { day: 2, drillIds: ['fh1', 'bh1'] },
    });
    expect(next.categories.map((c) => [c.name, c.tracks.length, c.tracks[0].days])).toEqual([
      ['Backhand', 1, { 2: ['bh1'] }],
      ['Forehand', 1, { 2: ['fh1'] }],
    ]);
  });

  it('moves a drill to another day and drops emptied rows', () => {
    const moved = editSchedule(legacy, categoryOf, {
      remove: { day: 1, drillId: 'fh1' },
      add: { day: 3, drillIds: ['fh1'] },
    });
    expect(moved.categories.find((c) => c.name === 'Forehand')?.tracks[0].days).toEqual({ 3: ['fh1'] });

    const removed = editSchedule(moved, categoryOf, { remove: { day: 3, drillId: 'fh1' } });
    expect(removed.categories.map((c) => c.name)).toEqual(['Backhand', 'Other']);
  });
});
