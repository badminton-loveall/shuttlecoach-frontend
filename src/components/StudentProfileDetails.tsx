import React from 'react';
import { useStudent } from '../hooks/useStudent';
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

const Tags: React.FC<{ title: string; items: string[]; className: string }> = ({ title, items, className }) => (
  <div>
    <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-xs)' }}>{title}</p>
    {items.length === 0 ? (
      <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>Your coach hasn't added any yet.</p>
    ) : (
      <div className="flex flex-wrap" style={{ gap: 'var(--space-xs)' }}>
        {items.map((item) => (
          <span key={item} className={`text-sm font-medium ${className}`} style={{ padding: 'var(--space-xs) var(--space-sm)', borderRadius: 'var(--radius-pill)' }}>
            {item}
          </span>
        ))}
      </div>
    )}
  </div>
);

export const StudentProfileDetails: React.FC<{ user: User }> = ({ user }) => {
  // A student's users.id === students.id
  const { student, loading, error } = useStudent(user.id);

  return (
    <>
    {student && (
      <div className="card" style={{ padding: '1.25rem' }}>
        <h3 style={{ margin: '0 0 1rem 0', fontSize: 'var(--font-md)', fontWeight: 'var(--weight-semibold)', color: 'var(--text-primary)' }}>
          Strengths &amp; Weaknesses
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
          <Tags title="Strengths" items={student.strengths ?? []} className="bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200" />
          <Tags title="Areas to Improve" items={student.weaknesses ?? []} className="bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200" />
        </div>
      </div>
    )}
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
