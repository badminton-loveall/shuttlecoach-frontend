import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import './ShareCourseDialog.css';

interface Colleague {
  id: string;
  name: string;
  email: string | null;
  centers: string[];
}

interface Share {
  coachId: string;
  name: string;
  canEdit: boolean;
}

interface Props {
  courseId: string;
  courseName: string;
  ownerName: string;
  onClose: () => void;
}

const Avatar: React.FC<{ name: string }> = ({ name }) => (
  <span className="share-dialog__avatar" aria-hidden="true">
    {name.charAt(0).toUpperCase()}
  </span>
);

/**
 * Share a course with coaches at your centers: find a person to add, then set
 * each one to Viewer or Editor. Changes apply immediately.
 */
export const ShareCourseDialog: React.FC<Props> = ({ courseId, courseName, ownerName, onClose }) => {
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [shares, setShares] = useState<Share[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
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
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async (request: () => Promise<unknown>) => {
    setError('');
    try {
      await request();
      await load();
    } catch {
      setError('Failed to update sharing.');
    }
  };

  const setRole = (coachId: string, canEdit: boolean) =>
    save(() => apiClient.put(`/courses/${courseId}/shares`, { coachId, canEdit }));

  const changeAccess = (coachId: string, value: string) =>
    value === 'remove'
      ? save(() => apiClient.delete(`/courses/${courseId}/shares/${coachId}`))
      : setRole(coachId, value === 'editor');

  const term = search.trim().toLowerCase();
  const candidates = colleagues.filter(
    (c) =>
      !shares.some((s) => s.coachId === c.id) &&
      [c.name, c.email ?? '', ...c.centers].some((text) => text.toLowerCase().includes(term))
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-label={`Share ${courseName}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">Share “{courseName}”</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="alert-base alert-warning">{error}</div>}

          <input
            autoFocus
            className="input"
            aria-label="Add coaches"
            placeholder="Add coaches by name, email or center"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {term && (
            <ul className="share-dialog__list">
              {candidates.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="share-dialog__person"
                    onClick={() => {
                      setSearch('');
                      void setRole(c.id, false);
                    }}
                  >
                    <Avatar name={c.name} />
                    <span className="share-dialog__who">
                      {c.name}
                      <span className="share-dialog__detail">{c.centers.join(', ')}</span>
                    </span>
                  </button>
                </li>
              ))}
              {candidates.length === 0 && !loading && (
                <li className="share-dialog__detail">No coach at your centers matches.</li>
              )}
            </ul>
          )}

          <h3 className="share-dialog__section-title">People with access</h3>
          <ul className="share-dialog__list">
            <li className="share-dialog__person">
              <Avatar name={ownerName} />
              <span className="share-dialog__who">{ownerName} (you)</span>
              <span className="share-dialog__detail">Owner</span>
            </li>
            {shares.map((s) => (
              <li key={s.coachId} className="share-dialog__person">
                <Avatar name={s.name} />
                <span className="share-dialog__who">
                  {s.name}
                  <span className="share-dialog__detail">
                    {colleagues.find((c) => c.id === s.coachId)?.centers.join(', ')}
                  </span>
                </span>
                <select
                  className="input"
                  aria-label={`Access for ${s.name}`}
                  value={s.canEdit ? 'editor' : 'viewer'}
                  onChange={(e) => void changeAccess(s.coachId, e.target.value)}
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                  <option value="remove">Remove access</option>
                </select>
              </li>
            ))}
          </ul>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" style={{ width: 'auto' }} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
