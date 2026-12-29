import React, { useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { Modal } from './Modal';
import './Practice.css';

interface Student {
  id: string;
  name: string;
  course: string | null;
  ownPlan: boolean;
}

interface Props {
  batch: { id: string; name: string };
  onClose: () => void;
}

/** Who is in a batch and which course each is on. */
const BatchStudentsModal: React.FC<Props> = ({ batch, onClose }) => {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient
      .get<{ students: Student[] }>(`/practice/batches/${batch.id}/courses`)
      .then((response) => setStudents(response.data.students))
      .catch(() => setError('Failed to load students.'));
  }, [batch.id]);

  return (
    <Modal title={`Students — ${batch.name}`} onClose={onClose}>
      {students?.length === 0 && <p className="text-small">No students in this batch yet.</p>}
      {students?.map((s) => (
        <p key={s.id} className="practice__row">
          <span className="practice__name">{s.name}</span>
          <span className="text-small">
            {s.course ?? 'No course'}
            {s.ownPlan ? ' · own list' : ''}
          </span>
        </p>
      ))}
      {error && <p className="text-small" role="alert">{error}</p>}
    </Modal>
  );
};

export default BatchStudentsModal;
