import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../../utils/apiClient';
import { Modal } from '../../components/Modal';
import { AlertDialog } from '../../components/AlertDialog';
import { askConfirm } from '../../utils/askConfirm';
import type { Center } from '../../types';
import './CentersListPage.css';
import '../../styles/pages.css';

interface MultiCenterCoach {
  id: string;
  name: string;
  email: string;
  centers: Array<{ id: string; name: string }>;
}

const errorText = (err: unknown) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Something went wrong.';

/** Admin: every head coach, and the centers each one runs. */
const MultiCenterCoachesPage: React.FC = () => {
  const [coaches, setCoaches] = useState<MultiCenterCoach[]>([]);
  const [centers, setCenters] = useState<Center[]>([]);
  // null: closed; 'new': adding; otherwise the coach being edited.
  const [editing, setEditing] = useState<MultiCenterCoach | 'new' | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [coachResponse, centerResponse] = await Promise.all([
        apiClient.get<{ coaches: MultiCenterCoach[] }>('/admin/multi-center-coaches'),
        apiClient.get<Center[]>('/admin/centers'),
      ]);
      setCoaches(coachResponse.data.coaches);
      setCenters(centerResponse.data);
    } catch (err) {
      setError(errorText(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const base = (id: string) => `/admin/multi-center-coaches/${id}`;

  const open = (coach: MultiCenterCoach | 'new') => {
    setName('');
    setEmail('');
    setSelected(coach === 'new' ? [] : coach.centers.map((c) => c.id));
    setEditing(coach);
  };
  const close = useCallback(() => setEditing(null), []);

  const toggle = (centerId: string) =>
    setSelected((ids) => (ids.includes(centerId) ? ids.filter((id) => id !== centerId) : [...ids, centerId]));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const current = editing === 'new' ? [] : editing.centers;
    const removed = current.filter((c) => !selected.includes(c.id));
    if (
      removed.length > 0 &&
      !(await askConfirm(
        `Remove ${(editing as MultiCenterCoach).name} from ${removed.map((c) => c.name).join(', ')}? Their curriculum will stop there.`,
        { confirmLabel: 'Remove' }
      ))
    ) {
      return;
    }

    setBusy(true);
    try {
      const id =
        editing === 'new'
          ? (await apiClient.post<{ id: string }>('/admin/multi-center-coaches', { name, email })).data.id
          : editing.id;
      for (const centerId of selected.filter((c) => !current.some((own) => own.id === c))) {
        await apiClient.post(`${base(id)}/centers`, { centerId });
      }
      for (const center of removed) {
        await apiClient.delete(`${base(id)}/centers/${center.id}`);
      }
      setMessage(editing === 'new' ? 'Coach added.' : 'Centers updated.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      // Reload even after a failure: part of the change may have gone through.
      setBusy(false);
      setEditing(null);
      await load();
    }
  };

  const invite = async (coach: MultiCenterCoach) => {
    if (!(await askConfirm(`Send an invite to ${coach.email}?`, { confirmLabel: 'Send', variant: 'primary' }))) return;
    try {
      await apiClient.post(`${base(coach.id)}/invite`);
      setMessage('Invite sent.');
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <div className="centers-list-page">
      <div className="centers-list-page__header">
        <div>
          <h1 className="admin-page-title">Coaches</h1>
          <p className="admin-page-subtitle">
            Head coaches and their centers. A coach with several centers can use their curriculum at
            each one; billing stays per center.
          </p>
        </div>
        <button type="button" className="btn btn-primary" style={{ width: 'auto' }} onClick={() => open('new')}>
          Add coach
        </button>
      </div>

      <div className="table-filter-section">
        {coaches.length === 0 ? (
          <div className="table-empty">No head coaches yet.</div>
        ) : (
          <div className="table-container">
            <table className="table-styled">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Centers</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {coaches.map((coach) => (
                  <tr key={coach.id}>
                    <td className="text-bold">{coach.name}</td>
                    <td className="text-muted">{coach.email}</td>
                    <td>{coach.centers.map((c) => c.name).join(', ') || 'None yet'}</td>
                    <td>
                      <div className="flex gap-2">
                        <button type="button" className="table-action-link table-action-link--info" aria-label={`Edit ${coach.name}`} onClick={() => open(coach)}>
                          Edit
                        </button>
                        <button type="button" className="table-action-link table-action-link--success" aria-label={`Invite ${coach.name}`} disabled={coach.centers.length === 0} onClick={() => void invite(coach)}>
                          Send invite
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Add coach' : `Edit ${editing.name}`} onClose={close}>
          <form className="modal-form" onSubmit={save}>
            {editing === 'new' ? (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="mc-name">Name</label>
                  <input id="mc-name" className="form-input" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="mc-email">Email</label>
                  <input id="mc-email" className="form-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </>
            ) : (
              <p className="text-small">{editing.email}</p>
            )}
            <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
              <legend className="form-label">Centers</legend>
              {centers.map((c) => (
                <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', padding: 'var(--space-xs) 0' }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />
                  {c.name}
                </label>
              ))}
            </fieldset>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={close}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </Modal>
      )}

      <AlertDialog message={error} onClose={() => setError('')} />
      <AlertDialog message={message} tone="success" onClose={() => setMessage('')} />
    </div>
  );
};

export default MultiCenterCoachesPage;
