import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { useCourses } from '../hooks/useCourses';
import { CourseLineUp, type LineUpCourse } from './CourseLineUp';
import { Modal } from './Modal';

interface Props {
  batch: { id: string; name: string };
  onClose: () => void;
}

/** The courses lined up for a batch. */
const BatchCoursesModal: React.FC<Props> = ({ batch, onClose }) => {
  const [plan, setPlan] = useState<LineUpCourse[] | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { courses } = useCourses();
  const url = `/practice/batches/${batch.id}`;

  const load = useCallback(async () => {
    try {
      setPlan((await apiClient.get<{ plan: LineUpCourse[] }>(`${url}/courses`)).data.plan);
    } catch {
      setMessage('Failed to load courses.');
    }
  }, [url]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (courseIds: string[]) => {
    setBusy(true);
    setMessage('');
    try {
      await apiClient.put(`${url}/plan`, { courseIds, date: new Date().toLocaleDateString('en-CA') });
      await load();
      setMessage('Saved.');
    } catch {
      setMessage('Failed to update courses.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Courses — ${batch.name}`} size="wide" onClose={onClose}>
      <p className="text-small" style={{ marginBottom: 'var(--space-sm)' }}>
        Drag a course onto the days to line it up. Each one follows on when the one before ends.
      </p>
      {plan && (
        <fieldset disabled={busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <CourseLineUp queue={plan} courses={courses} onChange={(ids) => void save(ids)} />
        </fieldset>
      )}
      {message && <p className="text-small" role="status">{message}</p>}
    </Modal>
  );
};

export default BatchCoursesModal;
