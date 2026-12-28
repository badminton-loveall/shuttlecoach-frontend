import React, { useState } from 'react';
import apiClient from '../utils/apiClient';
import type { BatchStudentDrill } from '../hooks/useBatchStudentsDrills';
import { AlertDialog } from './AlertDialog';

interface Props {
  batchId: string;
  date: string;
  students: BatchStudentDrill[];
  onChanged: () => void;
}

/**
 * Lets a coach pick which curriculum day is taught on the shown date, for the
 * whole batch or one student. Used to make up a missed day.
 */
export const CurriculumDayControl: React.FC<Props> = ({ batchId, date, students, onChanged }) => {
  const [studentId, setStudentId] = useState('');
  const [day, setDay] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const onCurriculum = students.filter((s) => s.totalDays);
  if (onCurriculum.length === 0) return null;
  const maxDay = Math.max(...onCurriculum.map((s) => s.totalDays!));

  const run = async (request: () => Promise<unknown>) => {
    setError('');
    try {
      await request();
      setDay('');
      setReason('');
      onChanged();
    } catch {
      setError('Failed to update the curriculum day.');
    }
  };

  const target = studentId ? { studentId, date } : { batchId, date };

  return (
    <div className="form-group-inline" style={{ flexWrap: 'wrap', marginBottom: 'var(--space-sm)' }}>
      <select className="input" aria-label="Who" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
        <option value="">Whole batch</option>
        {onCurriculum.map((s) => (
          <option key={s.studentId} value={s.studentId}>
            {s.fullName} — {s.dayNumber ? `Day ${s.dayNumber}` : 'completed'}
            {s.isOverride ? ' (assigned)' : ''}
          </option>
        ))}
      </select>
      <input className="input" type="number" min={1} max={maxDay} aria-label="Curriculum day" placeholder="Day" value={day} onChange={(e) => setDay(e.target.value)} />
      <input className="input" aria-label="Reason" placeholder="Reason (optional)" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      <button
        type="button"
        className="btn btn-primary"
        style={{ width: 'auto' }}
        disabled={!day}
        onClick={() => void run(() => apiClient.put('/curriculum-days/overrides', { ...target, dayNumber: Number(day), reason }))}
      >
        Assign day
      </button>
      <button type="button" className="text-action" onClick={() => void run(() => apiClient.delete('/curriculum-days/overrides', { data: target }))}>
        Reset to automatic
      </button>
      <AlertDialog message={error} onClose={() => setError('')} />
    </div>
  );
};
