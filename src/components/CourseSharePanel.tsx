import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';

interface Colleague {
  id: string;
  name: string;
  centers: string[];
}

interface Share {
  coachId: string;
  name: string;
  canEdit: boolean;
}

/** Lets a course owner share it with coaches at their centers, view-only or editable. */
export const CourseSharePanel: React.FC<{ courseId: string }> = ({ courseId }) => {
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [shares, setShares] = useState<Share[]>([]);
  const [coachId, setCoachId] = useState('');
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [coaches, current] = await Promise.all([
        apiClient.get<{ coaches: Colleague[] }>('/courses/shareable-coaches'),
        apiClient.get<{ shares: Share[] }>(`/courses/${courseId}/shares`),
      ]);
      setColleagues(coaches.data.coaches);
      setShares(current.data.shares);
    } catch {
      setError('Failed to load sharing.');
    }
  }, [courseId]);

  useEffect(() => {
    setCoachId('');
    setError('');
    void load();
  }, [load]);

  const save = async (request: () => Promise<unknown>) => {
    setError('');
    try {
      await request();
      setCoachId('');
      await load();
    } catch {
      setError('Failed to update sharing.');
    }
  };

  const share = (id: string, edit: boolean) =>
    save(() => apiClient.put(`/courses/${courseId}/shares`, { coachId: id, canEdit: edit }));

  return (
    <div className="card" style={{ marginBottom: 'var(--space-md)' }}>
      <h2 className="form-label">Shared with</h2>
      {error && <div className="alert-base alert-warning">{error}</div>}

      {shares.map((s) => (
        <div key={s.coachId} className="form-group-inline">
          <span style={{ flex: 1 }}>{s.name}</span>
          <label className="text-small">
            <input type="checkbox" style={{ width: 'auto' }} checked={s.canEdit} onChange={(e) => void share(s.coachId, e.target.checked)} /> Can edit
          </label>
          <button
            type="button"
            className="text-action text-action--danger"
            onClick={() => void save(() => apiClient.delete(`/courses/${courseId}/shares/${s.coachId}`))}
          >
            Remove
          </button>
        </div>
      ))}

      <div className="form-group-inline">
        <select className="input" aria-label="Coach to share with" value={coachId} onChange={(e) => setCoachId(e.target.value)}>
          <option value="">Choose a coach…</option>
          {colleagues
            .filter((c) => !shares.some((s) => s.coachId === c.id))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.centers.join(', ')})
              </option>
            ))}
        </select>
        <label className="text-small">
          <input type="checkbox" style={{ width: 'auto' }} checked={canEdit} onChange={(e) => setCanEdit(e.target.checked)} /> Can edit
        </label>
        <button type="button" className="btn btn-primary" style={{ width: 'auto' }} disabled={!coachId} onClick={() => void share(coachId, canEdit)}>
          Share
        </button>
      </div>
    </div>
  );
};
