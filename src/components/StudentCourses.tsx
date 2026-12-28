import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { useCourses } from '../hooks/useCourses';
import { notifyEnrollmentsChanged } from '../hooks/useStudentEnrollments';
import { notifyPracticeChanged } from '../hooks/usePracticeHistory';
import { CourseList, type ListedCourse } from './CourseList';
import './Practice.css';
import { AlertDialog } from './AlertDialog';
import { askConfirm } from '../utils/askConfirm';

interface Courses {
  current: { courseId: string; name: string; dayNumber: number | null; totalDays: number } | null;
  queue: ListedCourse[];
  fromBatch: boolean;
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

  const { current, queue, past, fromBatch } = data;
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

  const start = async (courseId: string) => {
    const name = courses.find((c) => c.id === courseId)?.name;
    const warning = current?.dayNumber ? `${current.name} is not finished. ` : '';
    if (!await askConfirm(`${warning}Start ${name} today?`)) return;
    void run(async () => {
      await apiClient.post(`/practice/students/${studentId}/start`, { courseId, date: today() });
      notifyEnrollmentsChanged();
      notifyPracticeChanged();
    });
  };

  const dayWise = courses.filter((c) => c.schedule && c.id !== current?.courseId);

  return (
    <div className="card-base">
      <h3 className="practice__title">Courses</h3>
      <p className="practice__row">
        {current
          ? `Now: ${current.name} — ${current.dayNumber ? `day ${current.dayNumber} of ${current.totalDays}` : 'all days finished'}`
          : 'No day-wise course running.'}
      </p>

      <div className="practice__row">
        <select className="input" aria-label="Start a course now" value="" onChange={(e) => e.target.value && void start(e.target.value)}>
          <option value="">Start a course now…</option>
          {dayWise.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <p className="text-small">
        {fromBatch ? "Coming up, from the batch plan. Changing it gives this student their own list." : 'Coming up'}
      </p>
      <CourseList
        courses={queue}
        addable={dayWise.filter((c) => !ids.includes(c.id))}
        onChange={(courseIds) => void saveQueue(courseIds)}
        keepLast={fromBatch}
      />

      {past.length > 0 && (
        <p className="text-small">
          Earlier: {past.map((p) => `${p.name} (from ${p.start})`).join(', ')}
        </p>
      )}
      <AlertDialog message={error} onClose={() => setError('')} />
    </div>
  );
};
