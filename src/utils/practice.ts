export interface PracticeEntry {
  date: string;
  drillId: string;
  drill: string;
  skill: string;
  level: number | null;
}

export interface LevelPoint {
  date: string;
  level: number;
}

const average = (values: number[]) =>
  Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 10) / 10;

/** The average rating on each rated date, oldest first. */
export function levelByDate(entries: PracticeEntry[]): LevelPoint[] {
  const dates = new Map<string, number[]>();
  for (const e of entries) {
    if (e.level === null) continue;
    dates.set(e.date, [...(dates.get(e.date) ?? []), e.level]);
  }
  return [...dates.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, levels]) => ({ date, level: average(levels) }));
}

export function skillTrends(entries: PracticeEntry[]): Array<{ skill: string; points: LevelPoint[] }> {
  return [...new Set(entries.map((e) => e.skill))]
    .sort((a, b) => a.localeCompare(b))
    .map((skill) => ({ skill, points: levelByDate(entries.filter((e) => e.skill === skill)) }));
}

/** One line per drill ever practised. */
export function drillSummaries(entries: PracticeEntry[]) {
  const drills = new Map<string, PracticeEntry[]>();
  for (const e of [...entries].sort((a, b) => a.date.localeCompare(b.date))) {
    drills.set(e.drillId, [...(drills.get(e.drillId) ?? []), e]);
  }
  return [...drills.entries()]
    .map(([drillId, rows]) => {
      const rated = rows.filter((r) => r.level !== null);
      return {
        drillId,
        drill: rows[rows.length - 1].drill,
        skill: rows[0].skill,
        days: new Set(rows.map((r) => r.date)).size,
        lastDate: rows[rows.length - 1].date,
        firstLevel: rated[0]?.level ?? null,
        latestLevel: rated[rated.length - 1]?.level ?? null,
      };
    })
    .sort((a, b) => a.skill.localeCompare(b.skill) || a.drill.localeCompare(b.drill));
}
