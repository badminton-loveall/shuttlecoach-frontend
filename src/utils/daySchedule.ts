import type { CourseSchedule } from '../types';

// The curriculum grid is one list of drills per day. It is stored in the
// schedule's existing shape as a single unnamed category with a single track.

/** day number -> ordered drill ids */
export type DayDrills = Record<number, string[]>;

const ROW_ID = 'days';

/** Every drill of each day. Also folds older schedules (several rows) into one. */
export function drillsByDay(schedule: CourseSchedule): DayDrills {
  const days: DayDrills = {};
  for (const category of schedule.categories) {
    for (const track of category.tracks) {
      for (const [day, ids] of Object.entries(track.days)) {
        days[Number(day)] = [...new Set([...(days[Number(day)] ?? []), ...ids])];
      }
    }
  }
  return days;
}

/**
 * Adds and/or removes drills on days. Added drills go in front of `before`,
 * or at the end; ones already on that day are moved there.
 */
export function editSchedule(
  schedule: CourseSchedule,
  change: { add?: { day: number; drillIds: string[]; before?: string }; remove?: { day: number; drillId: string } }
): CourseSchedule {
  const days = drillsByDay(schedule);

  if (change.remove) {
    const { day, drillId } = change.remove;
    days[day] = (days[day] ?? []).filter((id) => id !== drillId);
    if (days[day].length === 0) delete days[day];
  }
  if (change.add) {
    const { day, drillIds, before } = change.add;
    const current = days[day] ?? [];
    // Dropping a drill on its own slot leaves it where it is.
    const anchor = current
      .slice(before ? Math.max(current.indexOf(before), 0) : current.length)
      .find((id) => !drillIds.includes(id));
    const rest = current.filter((id) => !drillIds.includes(id));
    rest.splice(anchor ? rest.indexOf(anchor) : rest.length, 0, ...new Set(drillIds));
    days[day] = rest;
  }

  return {
    totalDays: schedule.totalDays,
    categories:
      Object.keys(days).length === 0
        ? []
        : [{ id: ROW_ID, name: '', tracks: [{ id: ROW_ID, days }] }],
  };
}
