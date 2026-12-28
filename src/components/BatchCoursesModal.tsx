import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { useCourses } from '../hooks/useCourses';
import { CourseList, type ListedCourse } from './CourseList';
import './Practice.css';
import { askConfirm } from '../utils/askConfirm';

interface BatchCourses {
  plan: ListedCourse[];
  currentCourseId: string | null;
  students: Array<{ id: string; name: string; course: string | null; ownPlan: boolean }>;
}

interface Props {
  batch: { id: string; name: string };
  onClose: () => void;
}

/** The courses planned for a batch, and starting one for everyone in it. */
const BatchCoursesModal: React.FC<Props> = ({ batch, onClose }) => {
  const [data, setData] = useState<BatchCourses | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { courses } = useCourses();
  const url = `/practice/batches/${batch.id}`;

  const load = useCallback(async () => {
    try {
      setData((await apiClient.get<BatchCourses>(`${url}/courses`)).data);
    } catch {
      setMessage('Failed to load courses.');
    }
  }, [url]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (request: () => Promise<string>) => {
    setBusy(true);
    setMessage('');
    try {
      const done = await request();
      await load();
      setMessage(done);
    } catch {
      setMessage('Failed to update courses.');
    } finally {
      setBusy(false);
    }
  };

  const dayWise = courses.filter((c) => c.schedule);
  const planned = data?.plan.map((c) => c.courseId) ?? [];
  const current = dayWise.find((c) => c.id === data?.currentCourseId);

  const savePlan = (courseIds: string[]) =>
    void run(async () => {
      await apiClient.put(`${url}/plan`, { courseIds });
      return 'Saved.';
    });

  const start = async (courseId: string) => {
    const course = dayWise.find((c) => c.id === courseId);
    const count = data?.students.filter((s) => !s.ownPlan && s.course !== course?.name).length ?? 0;
    if (!await askConfirm(`Start ${course?.name} today for ${count} student${count === 1 ? '' : 's'}?`)) return;
    void run(async () => {
      const { data: result } = await apiClient.post<{ started: number }>(`${url}/start`, {
        courseId,
        date: new Date().toLocaleDateString('en-CA'),
      });
      return `Started for ${result.started} student${result.started === 1 ? '' : 's'}.`;
    });
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" role="dialog" aria-label={`Courses for ${batch.name}`}>
        <div className="modal-header">
          <h2 className="modal-title">Courses — {batch.name}</h2>
          <button type="button" className="modal-close-btn" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {data?.plan && (
            <fieldset disabled={busy} style={{ border: 0, margin: 0, padding: 0 }}>
              <p className="practice__row">{current ? `Current course: ${current.name}` : 'No course started for this batch yet.'}</p>
              <div className="practice__row">
                <select className="input" aria-label="Start a course for this batch" value="" onChange={(e) => e.target.value && void start(e.target.value)}>
                  <option value="">Start a course for this batch…</option>
                  {dayWise.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <p className="text-small">Course plan</p>
              <CourseList courses={data.plan} addable={dayWise.filter((c) => !planned.includes(c.id))} onChange={savePlan} />

              <p className="text-small">Students</p>
              {data.students.map((s) => (
                <p key={s.id} className="practice__row">
                  <span className="practice__name">{s.name}</span>
                  <span className="text-small">
                    {s.course ?? 'No course'}
                    {s.ownPlan ? ' · own list' : ''}
                  </span>
                </p>
              ))}
            </fieldset>
          )}
          {message && <p className="text-small" role="status">{message}</p>}
        </div>
      </div>
    </div>
  );
};

export default BatchCoursesModal;
