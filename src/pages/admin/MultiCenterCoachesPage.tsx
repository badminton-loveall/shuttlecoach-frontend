import React, { useCallback, useEffect, useState } from 'react';
import apiClient from '../../utils/apiClient';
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

/** Admin: head coaches who run several centers, and which centers those are. */
const MultiCenterCoachesPage: React.FC = () => {
  const [coaches, setCoaches] = useState<MultiCenterCoach[]>([]);
  const [centers, setCenters] = useState<Center[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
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

  const run = async (request: () => Promise<unknown>, done: string) => {
    setError('');
    setMessage('');
    try {
      await request();
      setMessage(done);
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await apiClient.post('/admin/multi-center-coaches', { name, email });
      setName('');
      setEmail('');
    }, 'Coach added. Attach their centers below.');
  };

  const base = (id: string) => `/admin/multi-center-coaches/${id}`;

  return (
    <div className="centers-list-page">
      <div className="centers-list-page__header">
        <div>
          <h1 className="admin-page-title">Multi-center coaches</h1>
          <p className="admin-page-subtitle">
            One head coach running several centers. Their curriculum is available at every attached
            center; billing stays per center.
          </p>
        </div>
      </div>

      {error && <div className="alert-base alert-warning" role="alert">{error}</div>}
      {message && <div className="alert-base alert-success">{message}</div>}

      <form className="card form-group-inline" onSubmit={create} style={{ flexWrap: 'wrap' }}>
        <input className="input" aria-label="Coach name" placeholder="Coach name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" aria-label="Coach email" placeholder="Coach email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" className="btn btn-primary" style={{ width: 'auto' }}>Add coach</button>
      </form>

      {coaches.map((coach) => (
        <section key={coach.id} className="card" style={{ marginTop: 'var(--space-md)' }}>
          <div className="form-group-inline">
            <div style={{ flex: 1 }}>
              <strong>{coach.name}</strong>
              <div className="text-small">{coach.email}</div>
            </div>
            <button
              type="button"
              className="text-action text-action--primary"
              disabled={coach.centers.length === 0}
              onClick={() => void run(() => apiClient.post(`${base(coach.id)}/invite`), 'Invite sent.')}
            >
              Send invite
            </button>
          </div>

          {coach.centers.map((center) => (
            <div key={center.id} className="form-group-inline">
              <span style={{ flex: 1 }}>{center.name}</span>
              <button
                type="button"
                className="text-action text-action--danger"
                onClick={() => {
                  if (!window.confirm(`Remove ${coach.name} from ${center.name}? Their curriculum will stop there.`)) return;
                  void run(() => apiClient.delete(`${base(coach.id)}/centers/${center.id}`), 'Center removed.');
                }}
              >
                Remove
              </button>
            </div>
          ))}

          <select
            className="input"
            aria-label={`Attach a center to ${coach.name}`}
            value=""
            onChange={(e) =>
              void run(() => apiClient.post(`${base(coach.id)}/centers`, { centerId: e.target.value }), 'Center attached.')
            }
          >
            <option value="">Attach a center…</option>
            {centers
              .filter((c) => !coach.centers.some((own) => own.id === c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
          </select>
        </section>
      ))}
    </div>
  );
};

export default MultiCenterCoachesPage;
