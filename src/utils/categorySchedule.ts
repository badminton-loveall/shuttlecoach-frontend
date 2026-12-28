import type { CourseSchedule } from '../types';

// The curriculum grid has one row per drill category (Backhand, Forehand, …).
// A schedule keeps its stored shape, with each category holding a single track.

export const UNKNOWN_CATEGORY = 'Other';

/** drill category -> day number -> ordered drill ids */
export type CategoryDays = Map<string, Record<number, string[]>>;

/**
 * Groups every drill in a schedule under its own category, keeping its day.
 * This also folds older schedules (custom categories, several tracks) into
 * category rows without losing drills.
 */
export function groupByDrillCategory(
  schedule: CourseSchedule,
  categoryOf: (drillId: string) => string | undefined
): CategoryDays {
  const rows: CategoryDays = new Map();
  for (const category of schedule.categories) {
    for (const track of category.tracks) {
      for (const [day, ids] of Object.entries(track.days)) {
        for (const id of ids) addToRows(rows, categoryOf(id) ?? UNKNOWN_CATEGORY, Number(day), id);
      }
    }
  }
  return rows;
}

function addToRows(rows: CategoryDays, category: string, day: number, drillId: string) {
  const days = rows.get(category) ?? {};
  if (!days[day]?.includes(drillId)) days[day] = [...(days[day] ?? []), drillId];
  rows.set(category, days);
}

function toSchedule(rows: CategoryDays, totalDays: number): CourseSchedule {
  return {
    totalDays,
    categories: [...rows.entries()]
      .filter(([, days]) => Object.keys(days).length > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, days]) => ({ id: name, name, tracks: [{ id: name, days }] })),
  };
}

/** Adds and/or removes drills on days; each drill lands in its category's row. */
export function editSchedule(
  schedule: CourseSchedule,
  categoryOf: (drillId: string) => string | undefined,
  change: { add?: { day: number; drillIds: string[] }; remove?: { day: number; drillId: string } }
): CourseSchedule {
  const rows = groupByDrillCategory(schedule, categoryOf);

  if (change.remove) {
    const { day, drillId } = change.remove;
    for (const days of rows.values()) {
      if (!days[day]) continue;
      days[day] = days[day].filter((id) => id !== drillId);
      if (days[day].length === 0) delete days[day];
    }
  }
  if (change.add) {
    const { day, drillIds } = change.add;
    for (const id of drillIds) addToRows(rows, categoryOf(id) ?? UNKNOWN_CATEGORY, day, id);
  }

  return toSchedule(rows, schedule.totalDays);
}
