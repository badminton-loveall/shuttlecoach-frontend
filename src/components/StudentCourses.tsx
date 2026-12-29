import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { useCourses } from '../hooks/useCourses';
import { notifyEnrollmentsChanged } from '../hooks/useStudentEnrollments';
import { notifyPracticeChanged } from '../hooks/usePracticeHistory';
import { CourseLineUp, type LineUpCourse } from './CourseLineUp';
import './Practice.css';
import { AlertDialog } from './AlertDialog';

interface Courses {
  current: (LineUpCourse & { dayNumber: number | null; totalDays: number }) | null;
  queue: LineUpCourse[];
  fromBatch: boolean;
  past: Array<{ name: string; start: string }>;
}

const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD

/** Coach view of a student's courses: the current one and those lined up after it. */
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

  // With nothing running there is nothing to line up behind, so it begins today
  const begin = (courseId: string) =>
    void run(async () => {
      await apiClient.post(`/practice/students/${studentId}/start`, { courseId, date: today() });
      notifyEnrollmentsChanged();
      notifyPracticeChanged();
    });

  return (
    <div className="card-base">
      <h3 className="practice__title">Courses</h3>
      <p className="text-small" style={{ marginBottom: 'var(--space-sm)' }}>
        Drag a course onto the days to line it up. Each one follows on when the one before ends.
        {fromBatch ? ' The line-up is from the batch plan; changing it gives this student their own list.' : ''}
      </p>

      <CourseLineUp
        current={current}
        queue={queue}
        courses={courses}
        onChange={saveQueue}
        onBegin={begin}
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
