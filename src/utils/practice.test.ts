import { describe, it, expect } from 'vitest';
import { levelByDate, skillTrends, drillSummaries, type PracticeEntry } from './practice';

const entry = (date: string, drillId: string, skill: string, level: number | null): PracticeEntry => ({
  date, drillId, drill: drillId.toUpperCase(), skill, level,
});

const entries = [
  entry('2027-01-11', 'lift', 'Backhand', 3),
  entry('2027-01-04', 'lift', 'Backhand', 1),
  entry('2027-01-04', 'drive', 'Forehand', 2),
  entry('2027-01-18', 'lift', 'Backhand', null),
];

describe('practice summaries', () => {
  it('averages rated drills per date and ignores unrated ones', () => {
    expect(levelByDate(entries)).toEqual([
      { date: '2027-01-04', level: 1.5 },
      { date: '2027-01-11', level: 3 },
    ]);
  });

  it('gives each skill its own trend', () => {
    expect(skillTrends(entries).map((s) => [s.skill, s.points.length])).toEqual([
      ['Backhand', 2],
      ['Forehand', 1],
    ]);
  });

  it('lists every practised drill with its first and latest level', () => {
    expect(drillSummaries(entries)[0]).toMatchObject({
      drill: 'LIFT', days: 3, firstLevel: 1, latestLevel: 3, lastDate: '2027-01-18',
    });
  });
});
