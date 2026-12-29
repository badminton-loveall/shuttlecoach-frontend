import React, { useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { useAuth } from '../contexts/AuthContext';
import { useStudent } from '../hooks/useStudent';
import { PhotoUpload } from './PhotoUpload';

/** A student changing their own photo. */
export const StudentPhoto: React.FC<{ studentId: string; initials: string }> = ({ studentId, initials }) => {
  const { student, applyUpdate } = useStudent(studentId);
  const { user, setPhoto } = useAuth();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  // A photo the coach added is kept on the student record; show it on the account too
  useEffect(() => {
    if (student?.profilePhoto) setPhoto(student.profilePhoto);
  }, [student?.profilePhoto, setPhoto]);

  const save = async (profilePhoto: string) => {
    setBusy(true);
    setStatus('Saving…');
    try {
      await apiClient.put(`/students/${studentId}/photo`, { profilePhoto });
      applyUpdate({ profilePhoto });
      setPhoto(profilePhoto);
      setStatus('Photo updated.');
    } catch {
      setStatus('Failed to save the photo. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PhotoUpload
        value={student?.profilePhoto || user?.profilePhoto || ''}
        fallback={initials}
        onChange={(photo) => void save(photo)}
        disabled={busy}
        bare
      />
      {status && <p className="text-small" role="status">{status}</p>}
    </div>
  );
};
