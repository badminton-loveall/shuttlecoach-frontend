import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { useCourses } from '../hooks/useCourses';
import { notifyEnrollmentsChanged } from '../hooks/useStudentEnrollments';
import { notifyPracticeChanged } from '../hooks/usePracticeHistory';
import './Practice.css';

interface Courses {
  current: { courseId: string; name: string; dayNumber: number | null; totalDays: number } | null;
  queue: Array<{ courseId: string; name: string; drills: string[] }>;
  past: Array<{ name: string; start: string }>;
}

const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD

/** Coach view of a student's courses: current, waiting in order, and done. */
export const StudentCourses: React.FC<{ studentId: string }> = ({ studentId }) => {
  const [data, setData] = useState<Courses | null>(null);
  const [error, setError] = useState('');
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

  const { current, queue, past } = data;
  const ids = queue.map((q) => q.courseId);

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
    run(() => apiClient.put(`/practice/students/${studentId}/queue`, { courseIds }));

  const move = (index: number, by: number) => {
    const next = [...ids];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    void saveQueue(next);
  };

  const startNext = () => {
    if (current?.dayNumber && !window.confirm('The current course is not finished. Start the next one now?')) return;
    void run(async () => {
      await apiClient.post(`/practice/students/${studentId}/start-next`, { date: today() });
      notifyEnrollmentsChanged();
      notifyPracticeChanged();
    });
  };

  const addable = courses.filter((c) => !ids.includes(c.id) && c.id !== current?.courseId && c.schedule);

  return (
    <div className="card-base">
      <h3 className="practice__title">Courses</h3>
      <p className="practice__row">
        {current
          ? `Now: ${current.name} — ${current.dayNumber ? `day ${current.dayNumber} of ${current.totalDays}` : 'all days finished'}`
          : 'No day-wise course running.'}
      </p>

      {queue.map((course, index) => (
        <details key={course.courseId}>
          <summary className="practice__row">
            <span className="practice__name">
              {index + 1}. {course.name} ({course.drills.length} drills)
            </span>
            <button type="button" className="text-action" aria-label={`Move ${course.name} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
            <button type="button" className="text-action" aria-label={`Move ${course.name} down`} disabled={index === queue.length - 1} onClick={() => move(index, 1)}>↓</button>
            <button type="button" className="text-action" onClick={() => void saveQueue(ids.filter((id) => id !== course.courseId))}>Remove</button>
          </summary>
          <ol>
            {course.drills.map((drill) => (
              <li key={drill} className="text-small">{drill}</li>
            ))}
          </ol>
        </details>
      ))}

      <div className="practice__row">
        <select className="input" aria-label="Add a course to the queue" value="" onChange={(e) => e.target.value && void saveQueue([...ids, e.target.value])}>
          <option value="">Add a course to follow…</option>
          {addable.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        {queue.length > 0 && (
          <button type="button" className="btn btn-primary" style={{ width: 'auto' }} onClick={startNext}>
            Start next course
          </button>
        )}
      </div>

      {past.length > 0 && (
        <p className="text-small">
          Earlier: {past.map((p) => `${p.name} (from ${p.start})`).join(', ')}
        </p>
      )}
      {error && <p className="text-small" role="alert">{error}</p>}
    </div>
  );
};
