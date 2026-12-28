import React, { useState } from 'react';
import apiClient from '../utils/apiClient';
import { usePracticeHistory, notifyPracticeChanged } from '../hooks/usePracticeHistory';
import './Practice.css';
import { AlertDialog } from './AlertDialog';

const LEVELS = [0, 1, 2, 3, 4];

/** The coach's 0–4 ratings for the drills a student practised on a date. */
export const PracticeRating: React.FC<{ studentId: string; date: string }> = ({ studentId, date }) => {
  const { entries, loading, error } = usePracticeHistory(studentId);
  const [saveError, setSaveError] = useState('');
  const rows = entries.filter((e) => e.date === date);

  const save = async (ratings: Array<{ drillId: string; level: number | null }>) => {
    setSaveError('');
    try {
      await apiClient.put(`/practice/students/${studentId}/ratings`, { date, ratings });
      notifyPracticeChanged();
    } catch {
      setSaveError('Failed to save the rating.');
    }
  };

  const toLevel = (value: string) => (value === '' ? null : Number(value));
  const options = (
    <>
      {LEVELS.map((level) => (
        <option key={level} value={level}>
          Level {level}
        </option>
      ))}
    </>
  );

  if (loading) return null;
  if (error) return <p className="text-small" role="alert">{error}</p>;
  if (rows.length === 0) {
    return <p className="text-small">No practice recorded for this date. Mark attendance first.</p>;
  }

  return (
    <div>
      <div className="practice__row">
        <strong className="practice__name">Rate practice</strong>
        <select className="input" aria-label="Rate all drills" value="" onChange={(e) =>
          e.target.value !== '' &&
          void save(rows.map((r) => ({ drillId: r.drillId, level: Number(e.target.value) })))
        }>
          <option value="">Rate all…</option>
          {options}
        </select>
      </div>
      {rows.map((r) => (
        <div key={r.drillId} className="practice__row">
          <span className="practice__name">{r.drill}</span>
          <select className="input" aria-label={`Level for ${r.drill}`} value={r.level ?? ''} onChange={(e) =>
            void save([{ drillId: r.drillId, level: toLevel(e.target.value) }])
          }>
            <option value="">Not rated</option>
            {options}
          </select>
        </div>
      ))}
      <AlertDialog message={saveError} onClose={() => setSaveError('')} />
    </div>
  );
};
