import React from 'react';
import type { Student } from '../types';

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

/** What the coach has recorded about a student, read-only for the student. */
export const StudentCoachNotes: React.FC<{ student: Student }> = ({ student }) => (
  <div className="card" style={{ padding: '1.25rem' }}>
    <h3 style={{ margin: '0 0 1rem 0', fontSize: 'var(--font-md)', fontWeight: 'var(--weight-semibold)', color: 'var(--text-primary)' }}>
      Coach Notes
    </h3>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      <Tags title="Strengths" items={student.strengths ?? []} className="bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200" />
      <Tags title="Areas to Improve" items={student.weaknesses ?? []} className="bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200" />
      <div>
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-xs)' }}>Coach Feedback</p>
        <p className="text-sm" style={{ color: student.coachFeedback ? 'var(--text-primary)' : 'var(--text-tertiary)', whiteSpace: 'pre-wrap' }}>
          {student.coachFeedback || 'No feedback yet.'}
        </p>
      </div>
    </div>
  </div>
);

export default StudentCoachNotes;
