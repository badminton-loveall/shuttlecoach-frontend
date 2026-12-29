import React, { useMemo } from 'react';
import { StatCard } from './StatCard';
import { useAttendanceStats } from '../hooks/useAttendance';
import { useSessionNotes } from '../hooks/useSessionSchedule';
import { formatDate } from '../utils/formatters';
import type { Student } from '../types';

const cardStyle: React.CSSProperties = {
  borderRadius: 'var(--radius-md)',
  padding: 'var(--space-lg)',
  backgroundColor: 'var(--surface-card)',
};

const headingStyle: React.CSSProperties = {
  fontSize: 'var(--font-lg)',
  fontWeight: 'var(--weight-semibold)',
  color: 'var(--text-primary)',
  marginBottom: 'var(--space-md)',
};

interface Props {
  student: Student;
  /** When the latest skill assessment was recorded; the next is due 60 days later */
  lastAssessedAt?: Date;
}

/** Skill level, attendance, next assessment, and what the coach has written. */
export const StudentTrainingSummary: React.FC<Props> = ({ student, lastAssessedAt }) => {
  const { stats, loading: attendanceLoading } = useAttendanceStats({ studentId: student.id });
  const { notes, loading: notesLoading } = useSessionNotes(
    student.batchId ? { batchId: student.batchId } : undefined
  );

  const attendance = useMemo(() => {
    const total = (stats ?? []).reduce((sum, s) => sum + s.totalSessions, 0);
    if (total === 0) return null;
    const attended = stats.reduce((sum, s) => sum + s.attended + s.late, 0);
    return Math.round((attended / total) * 100);
  }, [stats]);
  const lowAttendance = attendance !== null && attendance < 75;

  const recentNotes = useMemo(
    () => [...notes].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)).slice(0, 5),
    [notes]
  );

  const nextAssessment = useMemo(() => {
    if (!lastAssessedAt) return null;
    const due = new Date(lastAssessedAt);
    due.setDate(due.getDate() + 60);
    return due;
  }, [lastAssessedAt]);

  return (
    <>
      <div className="card-grid">
        <StatCard title="Skill Level" value={student.skillLevel} variant="primary" compact />
        <StatCard
          title="Attendance"
          value={attendanceLoading ? '...' : attendance !== null ? `${attendance}%` : 'N/A'}
          label={lowAttendance ? 'Below 75% target' : undefined}
          variant={lowAttendance ? 'danger' : 'info'}
          compact
        />
        <StatCard
          title="Next Assessment"
          value={nextAssessment ? formatDate(nextAssessment) : 'Not scheduled'}
          variant="info"
          compact
        />
      </div>

      <div className="shadow-md" style={cardStyle}>
        <h2 style={headingStyle}>Coach's Notes</h2>
        {notesLoading ? (
          <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>Loading notes...</p>
        ) : recentNotes.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>No notes from your coach yet.</p>
        ) : (
          <div className="section-stack" style={{ gap: 'var(--space-sm)' }}>
            {recentNotes.map((note) => (
              <div
                key={note.id}
                style={{
                  borderRadius: 'var(--radius-md)',
                  padding: 'var(--space-md)',
                  backgroundColor: 'var(--surface-hover)',
                  borderLeft: '3px solid var(--color-primary, #B8E135)',
                }}
              >
                <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--text-tertiary)', marginBottom: 'var(--space-xs)' }}>
                  {formatDate(note.sessionDate)}
                </p>
                <p className="text-sm" style={{ color: 'var(--text-primary)' }}>{note.noteText}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {student.coachFeedback && (
        <div className="shadow-md" style={cardStyle}>
          <h2 style={headingStyle}>Coach Feedback</h2>
          <p style={{ color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{student.coachFeedback}</p>
        </div>
      )}
    </>
  );
};

export default StudentTrainingSummary;
