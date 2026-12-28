import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth, useSwitchCenter } from '../contexts/AuthContext';
import apiClient from '../utils/apiClient';
import '../styles/pages.css';
import { AlertDialog } from '../components/AlertDialog';

interface CenterSummary {
  centerId: string;
  name: string;
  location: string | null;
  isActive: boolean;
  students: number;
  batches: number;
  coaches: number;
  presentToday: number;
  joinRequests: number;
  feesDue: number | null;
}

/** One view across every center the signed-in head coach runs. */
const MyCentersPage: React.FC = () => {
  const [centers, setCenters] = useState<CenterSummary[] | null>(null);
  const [error, setError] = useState('');
  const { activeCenterId } = useAuth();
  const switchCenter = useSwitchCenter();
  const navigate = useNavigate();

  useEffect(() => {
    void (async () => {
      try {
        const response = await apiClient.get<{ centers: CenterSummary[] }>('/memberships/dashboard');
        setCenters(response.data.centers);
      } catch {
        setError('Failed to load your centers.');
      }
    })();
  }, []);

  const open = (centerId: string) => {
    if (centerId !== activeCenterId) switchCenter(centerId);
    navigate('/dashboard');
  };

  const total = (key: 'students' | 'batches' | 'presentToday' | 'joinRequests') =>
    (centers ?? []).reduce((sum, c) => sum + c[key], 0);

  return (
    <DashboardLayout>
      <div className="page-container">
        <div className="section-stack">
          <div className="page-header">
            <div>
              <h1 className="page-header-title">My Centers</h1>
              <p className="page-header-subtitle">
                {centers
                  ? `${centers.length} centers · ${total('students')} students · ${total('presentToday')} present today · ${total('joinRequests')} join requests`
                  : 'Loading…'}
              </p>
            </div>
          </div>

          <AlertDialog message={error} onClose={() => setError('')} />

          {centers && (
            <div className="table-container">
              <table className="table-styled">
                <thead>
                  <tr>
                    <th>Center</th>
                    <th>Students</th>
                    <th>Batches</th>
                    <th>Coaches</th>
                    <th>Present today</th>
                    <th>Join requests</th>
                    <th>Fees due</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {centers.map((c) => (
                    <tr key={c.centerId}>
                      <td>
                        {c.name}
                        {!c.isActive && ' (inactive)'}
                        {c.location && <div className="text-small">{c.location}</div>}
                      </td>
                      <td>{c.students}</td>
                      <td>{c.batches}</td>
                      <td>{c.coaches}</td>
                      <td>{c.presentToday}</td>
                      <td>{c.joinRequests}</td>
                      <td>{c.feesDue === null ? '—' : `₹${c.feesDue.toLocaleString('en-IN')}`}</td>
                      <td>
                        <button type="button" className="table-action-link table-action-link--primary" onClick={() => open(c.centerId)}>
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default MyCentersPage;
