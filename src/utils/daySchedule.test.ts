import { describe, it, expect } from 'vitest';
import { drillsByDay, editSchedule } from './daySchedule';

const legacy = {
  totalDays: 3,
  categories: [
    { id: 'Backhand', name: 'Backhand', tracks: [{ id: 'a', days: { 1: ['bh1'], 2: ['bh2'] } }] },
    { id: 'Forehand', name: 'Forehand', tracks: [{ id: 'b', days: { 1: ['fh1', 'bh1'] } }] },
  ],
};

describe('day schedule', () => {
  it('merges rows into one list per day without losing or repeating drills', () => {
    expect(drillsByDay(legacy)).toEqual({ 1: ['bh1', 'fh1'], 2: ['bh2'] });
  });

  it('saves a single unnamed row', () => {
    const next = editSchedule(legacy, { add: { day: 3, drillIds: ['fh1'] } });
    expect(next.categories).toHaveLength(1);
    expect(next.categories[0].name).toBe('');
    expect(next.categories[0].tracks[0].days).toEqual({ 1: ['bh1', 'fh1'], 2: ['bh2'], 3: ['fh1'] });
  });

  it('reorders drills within a day', () => {
    const day = { totalDays: 1, categories: [] };
    const full = editSchedule(day, { add: { day: 1, drillIds: ['a', 'b', 'c'] } });
    const order = (drillId: string, before?: string) =>
      drillsByDay(editSchedule(full, { add: { day: 1, drillIds: [drillId], before } }))[1];

    expect(order('c', 'a')).toEqual(['c', 'a', 'b']);
    expect(order('a', 'c')).toEqual(['b', 'a', 'c']);
    expect(order('a')).toEqual(['b', 'c', 'a']);
    expect(order('b', 'b')).toEqual(['a', 'b', 'c']);
    expect(order('d', 'b')).toEqual(['a', 'd', 'b', 'c']);
  });

  it('moves and removes drills', () => {
    const moved = editSchedule(legacy, {
      remove: { day: 2, drillId: 'bh2' },
      add: { day: 3, drillIds: ['bh2'] },
    });
    expect(drillsByDay(moved)).toEqual({ 1: ['bh1', 'fh1'], 3: ['bh2'] });

    const empty = editSchedule(
      { totalDays: 1, categories: [] },
      { remove: { day: 1, drillId: 'bh1' } }
    );
    expect(empty.categories).toEqual([]);
  });
});
