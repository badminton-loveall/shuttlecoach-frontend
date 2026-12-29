import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import apiClient from '../utils/apiClient';
import { useCourses, type Course } from '../hooks/useCourses';
import { notifyEnrollmentsChanged } from '../hooks/useStudentEnrollments';
import { notifyPracticeChanged } from '../hooks/usePracticeHistory';
import type { ListedCourse } from './CourseList';
import './Practice.css';
import './CurriculumDayGrid.css';
import { AlertDialog } from './AlertDialog';
import { askConfirm } from '../utils/askConfirm';

interface Courses {
  current: { courseId: string; name: string; dayNumber: number | null; totalDays: number } | null;
  queue: ListedCourse[];
  fromBatch: boolean;
  past: Array<{ name: string; start: string }>;
}

/** A column to drop on: the running course, or a position in the coming-up list. */
type Slot = 'now' | number;

interface Drag {
  courseId: string;
  name: string;
  x: number;
  y: number;
}

const DRAG_THRESHOLD_PX = 4;
const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
const stopDrag = (e: React.PointerEvent) => e.stopPropagation();

/**
 * Coach view of a student's courses, laid out like the curriculum editor:
 * a course library to drag from, and columns for now and what comes next.
 */
export const StudentCourses: React.FC<{ studentId: string }> = ({ studentId }) => {
  const [data, setData] = useState<Courses | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<Slot | null>(null);
  const { courses } = useCourses();

  const load = useCallback(async () => {
    try {
      const response = await apiClient.get<Courses>(`/practice/students/${studentId}/courses`, {
        params: { date: today() },
      });
      setData(response.data);
    } catch {
      setError('Failed to load courses.');
    }
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data?.queue) return error ? <p className="text-small" role="alert">{error}</p> : null;

  const { current, queue, past, fromBatch } = data;
  const ids = queue.map((q) => q.courseId);
  const dayWise = courses.filter((c) => c.schedule && c.id !== current?.courseId);
  const addable = dayWise.filter((c) => !ids.includes(c.id));
  const lockLast = fromBatch && queue.length === 1; // an empty list cannot be saved

  const run = async (request: () => Promise<unknown>) => {
    setError('');
    try {
      await request();
      await load();
    } catch {
      setError('Failed to update courses.');
    }
  };

  const saveQueue = (courseIds: string[]) =>
    void run(() => apiClient.put(`/practice/students/${studentId}/queue`, { courseIds }));

  const start = async (courseId: string, name: string) => {
    const warning = current?.dayNumber ? `${current.name} is not finished. ` : '';
    if (!await askConfirm(`${warning}Start ${name} today?`)) return;
    void run(async () => {
      await apiClient.post(`/practice/students/${studentId}/start`, { courseId, date: today() });
      notifyEnrollmentsChanged();
      notifyPracticeChanged();
    });
  };

  const drop = (courseId: string, name: string, slot: Slot) => {
    if (slot === 'now') {
      void start(courseId, name);
      return;
    }
    const next = ids.filter((id) => id !== courseId);
    next.splice(slot, 0, courseId);
    if (next.join() !== ids.join()) saveQueue(next);
  };

  // Pointer Events, as in CurriculumDayGrid, so dragging also works on touch
  const startDrag = (courseId: string, name: string, e: React.PointerEvent) => {
    if (e.button > 0) return;
    e.preventDefault();
    const origin = { x: e.clientX, y: e.clientY };
    let moved = false;

    const slotAt = (ev: PointerEvent): Slot | null => {
      const value = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-slot]')?.dataset.slot;
      if (value === undefined) return null;
      return value === 'now' ? 'now' : Number(value);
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
      if (slot !== null) drop(courseId, name, slot);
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

  const cellClass = (slot: Slot) =>
    `curriculum-day-grid__cell${over === slot ? ' curriculum-day-grid__cell--hover' : ''}`;

  return (
    <div className="card-base">
      <h3 className="practice__title">Courses</h3>
      <p className="text-small" style={{ marginBottom: 'var(--space-sm)' }}>
        Drag a course into a column. Drop it on Now to start it today.
        {fromBatch ? ' Coming up is from the batch plan; changing it gives this student their own list.' : ''}
      </p>

      <div className="curriculum-day-grid">
        <div className="curriculum-day-grid__tree">
          <div className="curriculum-day-grid__tree-header">
            <span className="text-label">Course Library</span>
            <input
              type="text"
              className="input"
              placeholder="Search courses…"
              aria-label="Search courses"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ padding: '6px 10px', fontSize: '12px' }}
            />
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
                    <button type="button" className="text-action" aria-label={`Add ${c.name}`} onClick={() => saveQueue([...ids, c.id])}>
                      +
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="curriculum-day-grid__grid-wrapper">
          <div className="curriculum-day-grid__grid" style={{ gridTemplateColumns: `repeat(${queue.length + 2}, 200px)` }}>
            <div className="curriculum-day-grid__day-header">Now</div>
            {queue.map((q, index) => (
              <div key={q.courseId} className="curriculum-day-grid__day-header">Next {index + 1}</div>
            ))}
            <div className="curriculum-day-grid__day-header">Next {queue.length + 1}</div>

            <div className={cellClass('now')} data-slot="now">
              {current ? (
                <>
                  <strong className="text-small">{current.name}</strong>
                  <span className="text-small">
                    {current.dayNumber ? `Day ${current.dayNumber} of ${current.totalDays}` : 'All days finished'}
                  </span>
                </>
              ) : (
                <span className="curriculum-day-grid__cell-placeholder">No course running</span>
              )}
            </div>

            {queue.map((q, index) => (
              <div key={q.courseId} className={cellClass(index)} data-slot={index}>
                <div className="curriculum-day-grid__chip" title={q.name} onPointerDown={(e) => startDrag(q.courseId, q.name, e)}>
                  <span className="curriculum-day-grid__chip-name">{q.name}</span>
                  <button
                    type="button"
                    className="curriculum-day-grid__chip-remove"
                    aria-label={`Remove ${q.name}`}
                    disabled={lockLast}
                    onPointerDown={stopDrag}
                    onClick={() => saveQueue(ids.filter((id) => id !== q.courseId))}
                  >
                    ✕
                  </button>
                </div>
                <button type="button" className="text-action" aria-label={`Start ${q.name} now`} onClick={() => void start(q.courseId, q.name)}>
                  Start now
                </button>
                {q.drills.length === 0 ? (
                  <span className="text-small">No drills yet</span>
                ) : (
                  <ul style={{ margin: 0 }}>
                    {q.drills.map((drill) => (
                      <li key={drill} className="text-small">{drill}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            <div className={cellClass(queue.length)} data-slot={queue.length}>
              <span className="curriculum-day-grid__cell-placeholder">+ Drop a course</span>
            </div>
          </div>
        </div>
      </div>

      {past.length > 0 && (
        <p className="text-small">
          Earlier: {past.map((p) => `${p.name} (from ${p.start})`).join(', ')}
        </p>
      )}

      {drag && createPortal(
        <div className="curriculum-day-grid__drag-ghost" style={{ left: drag.x, top: drag.y }}>{drag.name}</div>,
        document.body
      )}
      <AlertDialog message={error} onClose={() => setError('')} />
    </div>
  );
};
