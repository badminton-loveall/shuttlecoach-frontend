import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Course } from '../hooks/useCourses';
import './CurriculumDayGrid.css';

/** A course with the drill names taught on each of its days. */
export interface LineUpCourse {
  courseId: string;
  name: string;
  days?: string[][];
}

interface Props {
  /** The course being taught now; its days come first and cannot be moved. */
  current?: (LineUpCourse & { dayNumber: number | null; totalDays: number }) | null;
  /** The courses lined up after it, in order. */
  queue: LineUpCourse[];
  /** All the coach's courses; the day-wise ones not yet listed can be added. */
  courses: Course[];
  onChange: (courseIds: string[]) => void;
  /** Takes over adding when there is no current course to line up behind. */
  onBegin?: (courseId: string) => void;
  /** Stops the last course being removed, where an empty list cannot be saved. */
  keepLast?: boolean;
}

interface Drag {
  courseId: string;
  name: string;
  x: number;
  y: number;
}

const DRAG_THRESHOLD_PX = 4;
const stopDrag = (e: React.PointerEvent) => e.stopPropagation();

/**
 * Courses laid out like the curriculum editor: a course library to drag from,
 * and one run of days with each course lined up after the one before.
 */
export const CourseLineUp: React.FC<Props> = ({ current, queue, courses, onChange, onBegin, keepLast }) => {
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const ids = queue.map((q) => q.courseId);
  const addable = courses.filter((c) => c.schedule && c.id !== current?.courseId && !ids.includes(c.id));
  const lockLast = keepLast && queue.length === 1;

  /** Puts a course at `position` in the line-up (0 = first in it). */
  const place = (courseId: string, position: number) => {
    if (!current && onBegin) {
      onBegin(courseId);
      return;
    }
    const next = ids.filter((id) => id !== courseId);
    next.splice(position, 0, courseId);
    if (next.join() !== ids.join()) onChange(next);
  };

  // Pointer Events, as in CurriculumDayGrid, so dragging also works on touch
  const startDrag = (courseId: string, name: string, e: React.PointerEvent) => {
    if (e.button > 0) return;
    e.preventDefault();
    const origin = { x: e.clientX, y: e.clientY };
    let moved = false;

    const slotAt = (ev: PointerEvent): number | null => {
      const value = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-slot]')?.dataset.slot;
      return value === undefined ? null : Number(value);
    };
    const onMove = (ev: PointerEvent) => {
      moved = moved || Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y) > DRAG_THRESHOLD_PX;
      if (!moved) return;
      setDrag({ courseId, name, x: ev.clientX, y: ev.clientY });
      setOver(slotAt(ev));
    };
    const finish = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      setDrag(null);
      setOver(null);
      const slot = moved && ev.type === 'pointerup' ? slotAt(ev) : null;
      if (slot !== null) place(courseId, slot);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  // The library, grouped by level like the Curriculum page
  const groups = new Map<string, Course[]>();
  addable
    .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    .forEach((c) => {
      const level = c.level?.trim() || 'Unspecified';
      groups.set(level, [...(groups.get(level) ?? []), c]);
    });

  // Every day of the current course, then of each course waiting, numbered on
  const lineUp = [
    ...(current ? [{ ...current, position: null as number | null }] : []),
    ...queue.map((q, position) => ({ ...q, position: position as number | null, totalDays: q.days?.length ?? 0, dayNumber: null })),
  ];
  const columns = lineUp.flatMap((course) =>
    // A course with no days yet still needs a column, so it can be seen and removed
    Array.from({ length: Math.max(course.totalDays, 1) }, (_, i) => ({
      course,
      day: i + 1,
      drills: course.days?.[i] ?? [],
    }))
  );
  const cellClass = (slot: number) =>
    `curriculum-day-grid__cell${over === slot ? ' curriculum-day-grid__cell--hover' : ''}`;

  return (
    <>
      <div className="curriculum-day-grid">
        <div className="curriculum-day-grid__tree">
          <div className="curriculum-day-grid__tree-header">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="text-label">Course Library</span>
              <button
                type="button"
                className="text-action"
                aria-label="Search courses"
                aria-expanded={searching}
                title="Search courses"
                onClick={() => {
                  setSearching(!searching);
                  setSearch(''); // a hidden search must not keep filtering
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
              </button>
            </div>
            {searching && (
              <input
                type="text"
                autoFocus
                className="input"
                placeholder="Search courses…"
                aria-label="Course name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} // may sit inside a form
                style={{ padding: '6px 10px', fontSize: '12px' }}
              />
            )}
          </div>
          <div className="curriculum-day-grid__tree-list">
            {groups.size === 0 && <p className="text-small" style={{ padding: 'var(--space-sm)' }}>No courses to add</p>}
            {[...groups].sort(([a], [b]) => a.localeCompare(b)).map(([level, list]) => (
              <div key={level} className="curriculum-day-grid__tree-category">
                <div className="curriculum-day-grid__tree-category-header">{level}</div>
                {list.map((c) => (
                  <div key={c.id} className="curriculum-day-grid__tree-drill">
                    <span
                      className="curriculum-day-grid__drag-handle"
                      title="Drag to a column"
                      onPointerDown={(e) => startDrag(c.id, c.name, e)}
                    >
                      ⠿
                    </span>
                    <span
                      className="curriculum-day-grid__drill-name"
                      style={{ cursor: 'grab' }}
                      title={c.name}
                      // Mouse only: on touch, swiping a name must still scroll the list.
                      onPointerDown={(e) => e.pointerType === 'mouse' && startDrag(c.id, c.name, e)}
                    >
                      {c.name}
                    </span>
                    <span className="badge badge-secondary">{c.schedule.totalDays} days</span>
                    <button type="button" className="text-action" aria-label={`Add ${c.name}`} onClick={() => place(c.id, queue.length)}>
                      +
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="curriculum-day-grid__grid-wrapper">
          <div className="curriculum-day-grid__grid" style={{ gridTemplateColumns: `repeat(${columns.length + 1}, 200px)` }}>
            {columns.map((column, i) => (
              <div key={`${column.course.courseId}-${column.day}`} className="curriculum-day-grid__day-header">
                Day {i + 1}
                {column.course.position === null && column.day === column.course.dayNumber ? ' · Next class' : ''}
              </div>
            ))}
            <div className="curriculum-day-grid__day-header">Day {columns.length + 1}</div>

            {/* One band per course, stretching from its first day to its last */}
            {lineUp.map((course, index) => {
              const { position } = course;
              return (
                <div
                  key={course.courseId}
                  className={`course-band course-band--${index % 4}${position === null ? '' : ' course-band--movable'}`}
                  style={{ gridColumn: `span ${Math.max(course.totalDays, 1)}` }}
                  data-slot={position ?? 0}
                  onPointerDown={position === null ? undefined : (e) => startDrag(course.courseId, course.name, e)}
                >
                  <span className="course-band__label" title={course.name}>
                    <span className="course-band__name">{course.name}</span>
                    {position !== null && (
                      <button
                        type="button"
                        className="curriculum-day-grid__chip-remove"
                        aria-label={`Remove ${course.name}`}
                        disabled={lockLast}
                        onPointerDown={stopDrag}
                        onClick={() => onChange(ids.filter((id) => id !== course.courseId))}
                      >
                        ✕
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
            <div />

            {columns.map(({ course, day, drills }) => {
              // Dropping on the current course lines up straight after it
              const slot = course.position ?? 0;
              return (
                <div key={`${course.courseId}-${day}`} className={cellClass(slot)} data-slot={slot}>
                  {drills.length === 0 ? (
                    <span className="curriculum-day-grid__cell-placeholder">No drills</span>
                  ) : (
                    drills.map((drill, i) => <span key={i} className="text-small">{drill}</span>)
                  )}
                </div>
              );
            })}

            <div className={cellClass(queue.length)} data-slot={queue.length}>
              <span className="curriculum-day-grid__cell-placeholder">+ Drop a course</span>
            </div>
          </div>
        </div>
      </div>

      {drag && createPortal(
        <div className="curriculum-day-grid__drag-ghost" style={{ left: drag.x, top: drag.y }}>{drag.name}</div>,
        document.body
      )}
    </>
  );
};
