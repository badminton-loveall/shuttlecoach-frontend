import React from 'react';
import { useStudent } from '../hooks/useStudent';
import { StudentCoachNotes } from './StudentCoachNotes';
import type { User } from '../types';
import { calculateAge } from '../utils/studentUtils';
import { toTitleCase } from '../utils/displayName';

/**
 * StudentProfileDetails
 * Read-only personal details for the logged-in student, shown on My Profile.
 * Name and email are skipped when they match the account card on that page.
 */

const isSameText = (a?: string, b?: string): boolean =>
  (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

const Detail: React.FC<{ label: string; value: React.ReactNode; wide?: boolean }> = ({ label, value, wide }) => (
  <div style={wide ? { gridColumn: '1 / -1' } : undefined}>
    <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-xs)' }}>{label}</p>
    <p className="text-base break-words" style={{ color: 'var(--text-primary)' }}>{value}</p>
  </div>
);

export const StudentProfileDetails: React.FC<{ user: User }> = ({ user }) => {
  // A student's users.id === students.id
  const { student, loading, error } = useStudent(user.id);

  return (
    <>
    {student && <StudentCoachNotes student={student} />}
    <div className="card" style={{ padding: '1.25rem' }}>
      <h3 style={{ margin: '0 0 1rem 0', fontSize: 'var(--font-md)', fontWeight: 'var(--weight-semibold)', color: 'var(--text-primary)' }}>
        Personal Details
      </h3>
      {loading ? (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>Loading your details...</p>
      ) : !student ? (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
          {error || 'Unable to load your details'}
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(200px, 100%), 1fr))', gap: 'var(--space-md)' }}>
          {!isSameText(student.fullName, user.name) && (
            <Detail label="Full Name" value={toTitleCase(student.fullName)} />
          )}
          <Detail label="Age" value={`${calculateAge(student.dateOfBirth)} years`} />
          <Detail label="Gender" value={student.gender} />
          <Detail label="Contact Phone" value={student.contactPhone} />
          {student.email && !isSameText(student.email, user.email) && (
            <Detail label="Email" value={student.email} />
          )}
          {student.baidNumber && <Detail label="BAID Number" value={student.baidNumber} />}
          {student.guardianName && <Detail label="Guardian Name" value={student.guardianName} />}
          {student.guardianPhone && <Detail label="Guardian Phone" value={student.guardianPhone} />}
          {student.bloodGroup && <Detail label="Blood Group" value={student.bloodGroup} />}
          {student.height && student.weight && (
            <>
              <Detail label="Height" value={`${student.height} cm`} />
              <Detail label="Weight" value={`${student.weight} kg`} />
              {student.bmi && <Detail label="BMI" value={student.bmi} />}
            </>
          )}
          {student.emergencyContact && <Detail label="Emergency Contact" value={student.emergencyContact} />}
          {student.medicalConditions && (
            <Detail label="Medical Conditions" value={student.medicalConditions} wide />
          )}
        </div>
      )}
    </div>
    </>
  );
};

export default StudentProfileDetails;
